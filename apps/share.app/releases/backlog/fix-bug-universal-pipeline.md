╰╴0:12 √ok % visnyk transcribe --model turbo video.mp4
🎙️ [1/1] Transcribing: video.mp4 (model: turbo · ~1.6 GB)...
💾 Saved text: video.txt
✅ [1/1] Completed: video.mp4 (0s · 3074.7x realtime)
🎉 Transcription completed! Processed: 1, Skipped: 0, Total: 1

╰╴0:13 √ok % ls -lah
total 113352
drwxr-xr-x  10 yaro  staff   320B Dec 19 00:13 .
drwxr-xr-x  16 yaro  staff   512B Dec  8 11:52 ..
-rw-r--r--@  1 yaro  staff   6.0K Nov  5 19:58 .DS_Store
-rw-r--r--   1 yaro  staff    45M Nov 23 19:38 video.mp4
-rw-r--r--@  1 yaro  staff     0B Dec 19 00:13 video.txt

╰╴0:13 √ok % ffmpeg -i video.mp4 -vn -c:a copy video.m4a
ffmpeg version 8.0.1 Copyright (c) 2000-2025 the FFmpeg developers
  built with Apple clang version 15.0.0 (clang-1500.3.9.4)
  configuration: --prefix=/Users/yaro/homebrew/Cellar/ffmpeg/8.0.1 --enable-shared --enable-pthreads --enable-version3 --cc=clang --host-cflags= --host-ldflags= --enable-ffplay --enable-gnutls --enable-gpl --enable-libaom --enable-libaribb24 --enable-libbluray --enable-libdav1d --enable-libharfbuzz --enable-libjxl --enable-libmp3lame --enable-libopus --enable-librav1e --enable-librist --enable-librubberband --enable-libsnappy --enable-libsrt --enable-libssh --enable-libsvtav1 --enable-libtesseract --enable-libtheora --enable-libvidstab --enable-libvmaf --enable-libvorbis --enable-libvpx --enable-libwebp --enable-libx264 --enable-libx265 --enable-libxml2 --enable-libxvid --enable-lzma --enable-libfontconfig --enable-libfreetype --enable-frei0r --enable-libass --enable-libopencore-amrnb --enable-libopencore-amrwb --enable-libopenjpeg --enable-libspeex --enable-libsoxr --enable-libzmq --enable-libzimg --disable-libjack --disable-indev=jack --enable-videotoolbox --enable-audiotoolbox --enable-neon
  libavutil      60.  8.100 / 60.  8.100
  libavcodec     62. 11.100 / 62. 11.100
  libavformat    62.  3.100 / 62.  3.100
  libavdevice    62.  1.100 / 62.  1.100
  libavfilter    11.  4.100 / 11.  4.100
  libswscale      9.  1.100 /  9.  1.100
  libswresample   6.  1.100 /  6.  1.100
Input #0, mov,mp4,m4a,3gp,3g2,mj2, from 'video.mp4':
  Metadata:
    major_brand     : isom
    minor_version   : 512
    compatible_brands: isomav01iso2mp41
    encoder         : Lavf62.3.100
  Duration: 00:05:07.47, start: 0.000000, bitrate: 1223 kb/s
  Stream #0:0[0x1](und): Video: av1 (libdav1d) (Main) (av01 / 0x31307661), yuv420p(tv, bt709), 1280x720, 1156 kb/s, 23.98 fps, 23.98 tbr, 11988 tbn (default)
    Metadata:
      handler_name    : VideoHandler
      vendor_id       : [0][0][0][0]
      encoder         : AOM Coding
  Stream #0:1[0x2](und): Audio: aac (HE-AAC) (mp4a / 0x6134706D), 44100 Hz, stereo, fltp, 63 kb/s (default)
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
Stream mapping:
  Stream #0:1 -> #0:0 (copy)
Output #0, ipod, to 'video.m4a':
  Metadata:
    major_brand     : isom
    minor_version   : 512
    compatible_brands: isomav01iso2mp41
    encoder         : Lavf62.3.100
  Stream #0:0(und): Audio: aac (HE-AAC) (mp4a / 0x6134706D), 44100 Hz, stereo, fltp, 63 kb/s (default)
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
Press [q] to stop, [?] for help
[out#0/ipod @ 0x7bff060300] video:0KiB audio:2382KiB subtitle:0KiB other streams:0KiB global headers:0KiB muxing overhead: 1.120336%
size=    2409KiB time=00:05:07.44 bitrate=  64.2kbits/s speed=1.82e+04x elapsed=0:00:00.01

╰╴0:17 √ok % visnyk transcribe --force --model turbo video.m4a
🎙️ [1/1] Transcribing: video.m4a (model: turbo · ~1.6 GB)...
🌐 Detected language: Russian
[00:52 < 00:53] [======>-----] 50% 152/307 🧠 Whisper chunk 1/2: [99%]


Instead of transcribing video file it produces empty video.txt, but audio is transcribing well.
