import MP4Box from 'https://esm.sh/mp4box@0.5.2';
import {Muxer, ArrayBufferTarget} from 'https://esm.sh/mp4-muxer@5.1.3';
import {daltonizeVideoFrame} from './video-daltonize.js';
import {loadColorMedia} from './color-storage.js';
import {createVideoProcessor} from './video-converter.js';

function getVideoExtradata(mp4boxfile, trackId){
    const trak = mp4boxfile.getTrackById(trackId);

    for(const entry of trak.mdia.minf.stbl.stsd.entries){
        const box = entry.avcC || entry.hvcC || entry.vpcC || entry.av1C;

        if(box){
            const stream = new MP4Box.DataStream(undefined, 0, MP4Box.DataStream.BIG_ENDIAN);

            box.write(stream);

            return new Uint8Array(stream.buffer, 8);
        }
    }

    return undefined;
}

function getAudioSpecificConfig(mp4boxfile, trackId){
    try{
        const trak = mp4boxfile.getTrackById(trackId);
        const entry = trak.mdia.minf.stbl.stsd.entries[0];

        return entry?.esds?.esd?.descs?.[0]?.descs?.[0]?.data;
    }
    catch{
        return undefined;
    }
}

async function verifyExportedMp4(blob, expectedFrames){
    const output = await blob.arrayBuffer();
    output.fileStart = 0;

    const parsed = MP4Box.createFile();

    let foundVideo = false;
    let validationError = null;

    parsed.onReady = (info) => {
        const video = info.videoTracks?.[0];

        if (!video || !video.nb_samples || video.nb_samples !== expectedFrames){
            validationError = new Error(`저장된 MP4의 비디오 샘플 수가 맞지 않습니다. ` + `인코딩=${expectedFrames}, 저장=${video?.nb_samples ?? 0}`);
            return;
        }

        foundVideo = true;
    };

    parsed.onError = (message) => {
        validationError = new Error('저장한 MP4 파싱 실패: ' + message);
    };

    parsed.appendBuffer(output);
    parsed.flush();

    if (validationError) {
        throw validationError;
    }

    if (!foundVideo) {
        throw new Error('저장된 MP4 파일에서 정상적인 비디오 트랙을 찾지 못했습니다.');
    }

    const url = URL.createObjectURL(blob);
    const player = document.createElement('video');
  
    player.muted = true;
    player.playsInline = true;
    player.preload = 'auto';

    try {
        await new Promise((resolve, reject) => {
            let done = false;

            const settle = (error) => {
                if (done) return;

                done = true;
                clearTimeout(timer);

                player.removeEventListener('loadeddata', onLoaded);
                player.removeEventListener('error', onError);

                if (error) reject(error);
                else resolve();
            };

            const onLoaded = () => {
                if (player.videoWidth > 0 && player.videoHeight > 0 && player.readyState >= 2) {
                    settle();
                }
                else {
                    settle(new Error('비디오 트랙은 있지만 브라우저가 실제 화면을 읽지 못합니다.'));
                }
            };

            const onError = () => settle(new Error('MP4 재생 검사 실패: ' + (player.error?.message || '비디오 디코딩 오류')));

            const timer = setTimeout(() => settle(new Error('MP4 첫 프레임을 읽지 못했습니다(10초 초과).')), 10000);

            player.addEventListener('loadeddata', onLoaded);
            player.addEventListener('error', onError);

            player.src = url;
            player.load();
        });
    }
    finally {
        player.removeAttribute('src');
        player.load();
        URL.revokeObjectURL(url);
    }
}

function sampleBrightness(imageData){
    const {data, width, height} = imageData;

    const strideX = Math.max(1, Math.floor(width / 12));
    const strideY = Math.max(1, Math.floor(height / 12));

    let sum = 0;
    let count = 0;

    for (let y = 0; y < height; y += strideY) {
        for (let x = 0; x < width; x += strideX) {
            const i = (y * width + x) * 4;

            sum += (data[i] + data[i + 1] + data[i + 2]) / 3;

            count++;
        }
    }

    return count ? sum / count : 0;
}

export async function exportConvertedVideo(file, colorType,{onProgress} = {}){
    if (!('VideoDecoder' in window) || !('VideoEncoder' in window)) {
      throw new Error('WebCodecs 지원이 필요합니다. 최신 Chrome 또는 Edge를 이용해 주세요.');
    }

    const arrayBuffer = await file.arrayBuffer();
    arrayBuffer.fileStart = 0;

    const workCanvas = document.createElement('canvas');
    const ctx = workCanvas.getContext('2d', {willReadFrequently: true});

    if (!ctx) {
        throw new Error('영상 변환용 Canvas 2D를 생성하지 못했습니다.');
    }

    return new Promise((resolve, reject) => {
        const mp4boxfile = MP4Box.createFile(true);

        let muxer = null;
        let videoDecoder = null;
        let videoEncoder = null;
        let videoTrack = null;
        let audioTrack = null;

        let totalSamples = 0;
        let queuedSamples = 0;
        let decodedFrames = 0;
        let encodedFrames = 0;
        let encodedBytes = 0;
        let extractedFrames = 0;

        let firstKeyframeSeen = false;
        let stopped = false;
        let decodingStarted = false;
        let firstSampleTimer = null;

        const pending = [];

        function fail(err) {
            if (stopped) return;

            stopped = true;

            if (firstSampleTimer) {
                clearTimeout(firstSampleTimer);
            }

            const error = err instanceof Error ? err : new Error(String(err));

            console.error('[고속 변환 실패]', {message: error.message, extractedFrames, queuedSamples, decodedFrames, encodedFrames, encodedBytes, totalSamples}, error);

            try {
                if (videoDecoder?.state === 'configured') {
                    videoDecoder.close();
                }
            }
            catch {}

            try {
                if (videoEncoder?.state === 'configured') {
                    videoEncoder.close();
                }
            }
            catch {}

            reject(error);
        }

        mp4boxfile.onError = (message) => {
            fail(new Error('MP4 분석 오류: ' + message));
        };

        mp4boxfile.onReady = async (info) => {
            try {
                videoTrack = info.videoTracks?.[0];

                if (!videoTrack) {
                    throw new Error('원본 동영상에서 비디오 트랙을 찾지 못했습니다.');
                }

                totalSamples = Number(videoTrack.nb_samples || 0);

                if (!totalSamples) {
                    throw new Error('원본 동영상의 비디오 샘플 수가 0개입니다.');
                }

                const width = videoTrack.video.width & ~1;
                const height = videoTrack.video.height & ~1;

                if (width <= 0 || height <= 0) {
                    throw new Error('잘못된 원본 영상 해상도입니다.');
                }

                workCanvas.width = width;
                workCanvas.height = height;

                const proposed = [width * height > 1920 * 1080 ? 'avc1.640033' : 'avc1.640028', 'avc1.42E028'];

                let encoderConfig = null;

                for (const codec of proposed) {
                    const config = {codec, width, height, bitrate: Math.max(2000000, Math.round(width * height * 4)), framerate: 30, avc: {format: 'avc'}, hardwareAcceleration: 'prefer-hardware'};

                    try {
                        const result = await VideoEncoder.isConfigSupported(config);

                        if (result.supported) {
                            encoderConfig = result.config;
                            break;
                        }
                    }
                    catch {}
                }

                if (stopped) return;

                if (!encoderConfig) {
                    throw new Error('이 해상도를 H.264로 인코딩할 수 없습니다.');
                }

                const candidateAudio = info.audioTracks?.[0];

                let audioConfig = null;

                if (candidateAudio?.codec?.startsWith('mp4a')) {
                    const asc = getAudioSpecificConfig(mp4boxfile, candidateAudio.id);

                    if (asc) {
                        audioTrack = candidateAudio;

                        audioConfig = {codec: 'aac', numberOfChannels: audioTrack.audio.channel_count, sampleRate: audioTrack.audio.sample_rate};
                    }
                    else {
                        console.warn('[고속 변환] AAC 설정을 찾지 못해 오디오 없이 저장합니다.');
                    }
                }

                muxer = new Muxer({
                    target: new ArrayBufferTarget(),
                    video: {codec: 'avc', width, height},
                    audio: audioConfig || undefined,
                    fastStart: 'in-memory',
                    firstTimestampBehavior: 'offset'
                });

                videoEncoder = new VideoEncoder({
                    output: (chunk, meta) => {
                        if (stopped) return;

                        try {
                            if (encodedFrames === 0 && chunk.type !== 'key') {
                                throw new Error('첫 번째 인코딩 프레임이 키프레임이 아닙니다.');
                            }

                            muxer.addVideoChunk(chunk, meta);

                            encodedFrames++;
                            encodedBytes += chunk.byteLength;
                        }
                        catch (err) {
                            fail(err);
                        }
                    }, error: fail
                });

                videoEncoder.configure(encoderConfig);

                videoDecoder = new VideoDecoder({
                    output: (videoFrame) => {
                        if (stopped) {
                            videoFrame.close();
                            return;
                        }

                        try {
                            ctx.drawImage(videoFrame, 0, 0, width, height);

                            const imageData = ctx.getImageData(0, 0, width, height);
                            const convertedData = daltonizeVideoFrame(imageData, colorType);
                            ctx.putImageData(convertedData, 0, 0);
                            const convertedFrame = new VideoFrame(workCanvas, {timestamp: videoFrame.timestamp, duration: videoFrame.duration});

                            try {
                                videoEncoder.encode(convertedFrame, {keyFrame: decodedFrames % 60 === 0});
                            }
                            finally {
                                convertedFrame.close();
                            }

                            decodedFrames++;

                            if (onProgress && totalSamples > 0) {
                                onProgress(Math.min(99, Math.round(decodedFrames / totalSamples * 100)));
                            }
                        }
                        catch (err) {
                            fail(err);
                        }
                        finally {
                            videoFrame.close();
                        }
                    }, error: fail
                });

                const description = getVideoExtradata(mp4boxfile, videoTrack.id);

                if (!description && /^avc1|^hvc1|^hev1/i.test(videoTrack.codec)) {
                    throw new Error('원본 비디오 디코딩에 필요한 코덱 설정을 찾지 못했습니다.');
                }

                const decoderConfig = {
                    codec: videoTrack.codec,
                    codedWidth: videoTrack.video.width,
                    codedHeight: videoTrack.video.height,

                    ...(description ? {description} : {})
                };

                const decoderSupport = await VideoDecoder.isConfigSupported(decoderConfig);

                if (stopped) return;

                if (!decoderSupport.supported) {
                    throw new Error('원본 비디오 코덱을 이 브라우저가 디코딩할 수 없습니다: ' + videoTrack.codec);
                }

                videoDecoder.configure(decoderSupport.config);

                mp4boxfile.setExtractionOptions(videoTrack.id, 'video', {nbSamples: 100});

                if (audioTrack) {
                    mp4boxfile.setExtractionOptions(audioTrack.id, 'audio', {nbSamples: 100});
                }

                firstSampleTimer = setTimeout(() => {
                    if (!extractedFrames) {
                        fail(new Error('원본 비디오 샘플을 추출하지 못했습니다.'));
                    }
                }, 15000);

                mp4boxfile.start();
            }
            catch (err) {
                fail(err);
            }
        };

        mp4boxfile.onSamples = (_trackId,user, samples) => {
            if (stopped) return;

            try {
                if (user === 'audio' && audioTrack && muxer) {
                    const asc = getAudioSpecificConfig(mp4boxfile, audioTrack.id);

                    samples.forEach((sample, idx) => {
                        const meta = idx === 0 && asc ? {decoderConfig: {codec: audioTrack.codec, numberOfChannels: audioTrack.audio.channel_count, sampleRate: audioTrack.audio.sample_rate, description: asc}} : undefined;

                        muxer.addAudioChunkRaw(
                            sample.data,
                            'key',
                            Math.round(sample.cts * 1000000 / sample.timescale),
                            Math.round(sample.duration * 1000000 / sample.timescale),
                            meta
                        );
                    });

                    return;
                }

                if (user === 'video') {
                    extractedFrames += samples.length;

                    if (firstSampleTimer) {
                        clearTimeout(firstSampleTimer);
                        firstSampleTimer = null;
                    }

                    pending.push(...samples);

                    if (!decodingStarted) {
                        decodingStarted = true;
                        processDecodeQueue();
                    }
                }
            }
            catch (err) {
                fail(err);
            }
        };

        async function processDecodeQueue() {
            try {
                while (!stopped) {
                    while (pending.length > 0 && !stopped) {
                        if (videoDecoder.decodeQueueSize > 8 || videoEncoder.encodeQueueSize > 8) {
                            await new Promise(r => setTimeout(r, 4));
                            continue;
                        }

                        const sample = pending.shift();
                        const data = sample.data;

                        if (!data?.byteLength) {
                            throw new Error('비어 있는 원본 비디오 프레임이 추출되었습니다.');
                        }

                        const isKey = Boolean(sample.is_sync ?? sample.is_rap);

                        if (queuedSamples === 0 && !isKey) {
                            throw new Error('영상의 첫 프레임이 키프레임이 아닙니다.');
                        }

                        if (isKey) {
                            firstKeyframeSeen = true;
                        }

                        videoDecoder.decode(new EncodedVideoChunk({
                            type: isKey ? 'key' : 'delta',
                            timestamp: Math.round(sample.cts * 1000000 / sample.timescale),
                            duration: Math.round(sample.duration * 1000000 / sample.timescale),
                            data
                        }));

                        queuedSamples++;
                    }

                    if (stopped) return;

                    if (queuedSamples >= totalSamples) {
                        break;
                    }

                    await new Promise(r => setTimeout(r, 10));
                }

                await videoDecoder.flush();

                if (stopped) return;

                await videoEncoder.flush();

                if (stopped) return;

                if (!firstKeyframeSeen || decodedFrames < 1 || encodedFrames < 1 || encodedBytes < 512) {
                    throw new Error(`영상 프레임 누락: ` + `추출=${extractedFrames}, ` + `디코딩=${decodedFrames}, ` + `인코딩=${encodedFrames}, ` + `영상 데이터=${encodedBytes}바이트`);
                }

                if (encodedFrames !== decodedFrames) {
                    throw new Error(`프레임 개수 불일치: ` + `디코딩=${decodedFrames}, ` + `인코딩=${encodedFrames}`);
                }

                muxer.finalize();

                const blob = new Blob([muxer.target.buffer],{type: 'video/mp4'});

                console.info('[고속 변환 결과]', {originalBytes: file.size, extractedFrames, decodedFrames, encodedFrames, encodedVideoBytes: encodedBytes, outputBytes: blob.size});

                await verifyExportedMp4(blob, encodedFrames);

                if (stopped) return;

                const downloadUrl = URL.createObjectURL(blob);
                const a = document.createElement('a');
                const originalName = file.name.replace(/\.[^.]+$/, '');

                a.href = downloadUrl;
                a.download = `${originalName}-readly-converted.mp4`;

                document.body.appendChild(a);

                a.click();
                a.remove();

                setTimeout(() => URL.revokeObjectURL(downloadUrl), 60000);

                try {
                    videoDecoder.close();
                }
                catch {}

                try {
                    videoEncoder.close();
                }
                catch {}

                stopped = true;

                if (onProgress) {
                    onProgress(100);
                }

                resolve();
            }
            catch (err) {
                fail(err);
            }
        }

        try {
            mp4boxfile.appendBuffer(arrayBuffer);
            mp4boxfile.flush();
        }
        catch (err) {
            fail(err);
        }
    });
}

const COLOR_TYPE_LABELS = {
  protan: '적색 계열 (Protan)',
  deutan: '녹색 계열 (Deutan)',
  tritan: '청색 계열 (Tritan)'
};

const PLAY_ICON = `
    <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M8 5l12 7-12 7z" fill="currentColor"/>
    </svg>`;

const PAUSE_ICON = `
    <svg viewBox="0 0 24 24" aria-hidden="true">
        <rect x="6" y="5" width="4" height="14" fill="currentColor"/>
        <rect x="14" y="5" width="4" height="14" fill="currentColor"/>
    </svg>`;

function formatTime(seconds){
      if(!Number.isFinite(seconds)){
            return '00:00';
      }

      const min = Math.floor(seconds / 60);
      const sec = Math.floor(seconds % 60);

      return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

async function initVideoResult(){
    const mediaData = await loadColorMedia();

    if(!mediaData || !mediaData.file){
        alert('업로드된 동영상이 없습니다. 업로드 화면으로 이동합니다.');

        window.location.href = 'color-upload.html';
        return;
    }

    const {file, colorType} = mediaData;

    const typeValueEl = document.querySelector('.applied-type__value');
    const downloadBtn = document.querySelector('.page-actions .btn--primary');
    const screenEl = document.querySelector('.player__screen');
    const badgeEl = document.querySelector('.player__badge');

    const [originalBtn, convertedBtn] = document.querySelectorAll('.player__toggle button');

    const bigPlayBtn = document.querySelector('.player__big-play');
    const playBtn = document.querySelector('.player__play');
    const timeEl = document.querySelector('.player__time');
    const progressInput = document.querySelector('.player__progress');
    const fullscreenBtn = document.querySelector('.player__fullscreen');
    const videoEl = document.createElement('video');
    
    videoEl.playsInline = true;
    videoEl.preload = 'auto';

    videoEl.style.position = 'absolute';
    videoEl.style.width = '1px';
    videoEl.style.height = '1px';
    videoEl.style.opacity = '0';
    videoEl.style.pointerEvents = 'none';

    const canvasEl = document.createElement('canvas');

    canvasEl.style.width = '100%';
    canvasEl.style.height = '100%';
    canvasEl.style.objectFit = 'contain';
    canvasEl.style.display = 'block';

    screenEl.prepend(videoEl, canvasEl);

    badgeEl.style.zIndex = '2';
    bigPlayBtn.style.zIndex = '2';

    typeValueEl.textContent = COLOR_TYPE_LABELS[colorType] || COLOR_TYPE_LABELS.protan;

    const processor = createVideoProcessor(videoEl, canvasEl, colorType);

    videoEl.src = URL.createObjectURL(file);

    function togglePlay(){
        if(videoEl.paused || videoEl.ended){
            videoEl.play();
        }
        else{
            videoEl.pause();
        }
    }

    bigPlayBtn.addEventListener('click', togglePlay);

    playBtn.addEventListener('click', togglePlay);

    canvasEl.addEventListener('click', togglePlay);

    videoEl.addEventListener('play', () => {
        bigPlayBtn.hidden = true;
        playBtn.innerHTML = PAUSE_ICON;
        playBtn.setAttribute('aria-label', '일시정지');
    });

    videoEl.addEventListener('pause', () => {
        bigPlayBtn.hidden = false;

        playBtn.innerHTML = PLAY_ICON;

        playBtn.setAttribute('aria-label', '재생');
    });

    function updatePlayerSize(){
        if(!videoEl.videoWidth || !videoEl.videoHeight){
            return;
        }

        if(document.fullscreenElement === screenEl){
            screenEl.style.width = '';
            screenEl.style.maxWidth = '';
            screenEl.style.height = '';
            screenEl.style.minHeight = '';
            screenEl.style.aspectRatio = '';
            screenEl.style.margin = '';

            return;
        }

        const videoRatio = videoEl.videoWidth / videoEl.videoHeight;

        screenEl.style.aspectRatio = `${videoEl.videoWidth} / ${videoEl.videoHeight}`;

        screenEl.style.width = '100%';
        screenEl.style.height = 'auto';
        screenEl.style.minHeight = '0';

        if(videoEl.videoHeight >= videoEl.videoWidth){
            const maxHeight = window.innerHeight * 0.72;
            const targetWidth = Math.max(320, Math.round(maxHeight * videoRatio));

            screenEl.style.maxWidth = `${targetWidth}px`;

            screenEl.style.margin = '0 auto';
        }
        else{
            screenEl.style.maxWidth = '100%';
            screenEl.style.margin = '';
        }
    }

    videoEl.addEventListener('loadedmetadata', () => {
        progressInput.max = Math.floor(videoEl.duration);
        progressInput.value = 0;

        timeEl.textContent = `00:00 / ${formatTime(videoEl.duration)}`;

        updatePlayerSize();
    });

    videoEl.addEventListener('timeupdate', () => {
        progressInput.value = Math.floor(videoEl.currentTime);
        timeEl.textContent = `${formatTime(videoEl.currentTime)} / ` + `${formatTime(videoEl.duration)}`;
    });

    progressInput.addEventListener('input', () => {
      videoEl.currentTime = Number(progressInput.value);
    });

    originalBtn.addEventListener('click', () => {
        originalBtn.setAttribute('aria-pressed', 'true');
        convertedBtn.setAttribute('aria-pressed', 'false');

        badgeEl.textContent = '원본 영상 보는 중';

        processor.setOriginalMode(true);
    });

    convertedBtn.addEventListener('click', () => {
        originalBtn.setAttribute('aria-pressed', 'false');
        convertedBtn.setAttribute('aria-pressed', 'true');

        badgeEl.textContent = '변환 결과 보는 중';

        processor.setOriginalMode(false);
    });

    fullscreenBtn.addEventListener('click', () => {
        if(!document.fullscreenElement){
            screenEl.requestFullscreen().catch(() => {});
        }
        else{
            document.exitFullscreen();
        }
    });

    document.addEventListener('fullscreenchange', updatePlayerSize);

    downloadBtn.addEventListener('click', async () => {
        const originalHTML = downloadBtn.innerHTML;

        downloadBtn.disabled = true;

        downloadBtn.textContent = '변환 준비 중... (0%)';

        try{
            await exportConvertedVideo(file, colorType, {onProgress: (percent) => {downloadBtn.textContent = `변환 저장 중... (${percent}%)`;}});
        }
        catch(error){
            console.error(error);

            alert(error.message || '동영상 변환 중 오류가 발생했습니다.');
        }
        finally{
            downloadBtn.disabled = false;
            downloadBtn.innerHTML = originalHTML;
        }
    });
}

initVideoResult();