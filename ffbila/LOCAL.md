# FFBila Studio 0.3 · Chuyển đổi tại máy

Chạy trên Windows x64 với Node.js 22+. Mở **FFBila.cmd** ở gốc kho hoặc chạy `node ffbila/local-studio.mjs`. Nếu trình duyệt không tự mở, dùng địa chỉ 127.0.0.1 in trong cửa sổ lệnh. Ctrl+C để đóng. Không cần npm. Giao diện cục bộ khác với phòng thử Web Speech trên Pages.

## Chuẩn bị một lần

1. Cài Node.js 22+ và FFmpeg trong PATH. Kiểm tra bằng `node -v` và `ffmpeg -version`. Đóng gói chữ, đọc WAV nhúng và phục hồi không cần FFmpeg hay mô hình.
2. Cài [Giọng Việt Studio x64 Turbo](https://github.com/cryptofundsasia-code/voice/tree/HEAD/studio) theo hướng dẫn của dự án. Cần bản đầy đủ có voice-core.exe, asr, turbo.py, py, cache và voices.json. Không dùng Lite hoặc x86 cho hai giọng. Công cụ dùng lại mô hình đã tải, không huấn luyện. Đường dẫn mặc định là %LOCALAPPDATA%\LongNgo\GiongViet-x64. Nếu cài nơi khác, đặt FFBILA_STUDIO trỏ đến thư mục chứa Voice.exe. Ưu tiên đường dẫn tạm ASCII cho lõi C++.
3. Chạy `node ffbila/bila.mjs voices`. Hai vị trí cố định là nam và nu. Mặc định tìm Hải Đăng hoặc Minh Quân và Hà My, Duyên Hà My, Ngọc Anh hoặc Mai Phương trong ID đã cài. Khi không khớp, đặt hai ID khác nhau từ voices.json theo thông tin giới tính của bộ giọng. Nghe thử để xác nhận phát âm và đúng giọng. Ví dụ CMD dưới đây chỉ dùng khi ID khớp.

```bat
set "FFBILA_STUDIO=C:\GiongViet"
set "FFBILA_NAM=Hải Đăng"
set "FFBILA_NU=Hà My"
node ffbila/bila.mjs voices
FFBila.cmd
```

4. Tùy chọn STT [BKAI GipFormer](https://github.com/xulytiengviet/bkai-gipformer-rs). Tải trọng số safetensors và tokens.txt vào model theo README của BKAI. Từ kho BKAI chạy `cargo run --release --features server -- serve model` trên CPU. Chọn BKAI trong Studio. FFBila gửi WAV mono PCM16 16 kHz đến POST http://127.0.0.1:8080/transcribe, không theo chuyển hướng. Chỉ dùng với máy chủ tin cậy. BKAI công bố mã và trọng số theo CC BY-NC 4.0, chỉ dùng phi thương mại theo giấy phép này.

Studio gọi trực tiếp voice-core.exe stt và Python turbo.py speak của Giọng Việt (MIT cho phần Studio, Long Ngo). Các engine ngoài và trọng số không nằm trong bản này, giữ giấy phép riêng. CVNSS 5.1.0-embed MIT tích hợp trong cvnss.js, bỏ hai phép gán thuộc tính vào API đóng băng để tương thích Node. Xem thêm [ghi công](THIRD-PARTY-NOTICES.md).

## Sử dụng

- Mở TXT UTF-8 hoặc nhập chữ. Bấm Đóng gói chữ để lưu, hoặc Tạo WAV sau khi chọn giọng. Tải kết quả trước tác vụ kế tiếp. WAV có cả chữ gốc. Khi đọc, Turbo dùng NFC và bỏ khoảng trắng ở hai đầu. Tối đa 3.000 ký tự mỗi lượt.
- Chọn bản thu (ưu tiên WAV, MP3, FLAC), bấm Chép lời và tải .bila. Tối đa 64 MiB, 10 phút, 65.536 đơn vị UTF-16 cho một phiên. FFmpeg chỉ chuyển đổi bản sao đưa vào STT. Chọn Mở để đọc .bila, sau đó Khôi phục tệp gốc và đổi đuôi .bin về đuôi cũ. Chỉnh sửa chữ không sửa phiên đã lưu.
- Khi WAV có khối bila, Chép lời lấy chữ từ metadata, bỏ qua ASR. Mở WAV trực tiếp để kiểm tra khối này. Tệp chuyển mã hoặc được biên tập có thể mất khối. Giữ WAV gốc. Tệp .bila và WAV nhúng chứa dữ liệu riêng tư không mã hóa.

## CLI từ gốc kho

```bat
node ffbila/bila.mjs pack goc.txt chu.bila
node ffbila/bila.mjs tts nam chu.bila nam.wav
node ffbila/bila.mjs text nam.wav lay-lai.txt
fc /b goc.txt lay-lai.txt
node ffbila/bila.mjs stt thu.wav phien.bila studio
node ffbila/bila.mjs verify phien.bila
node ffbila/bila.mjs inspect phien.bila
node ffbila/bila.mjs restore phien.bila phuc-hoi.wav
fc /b thu.wav phuc-hoi.wav
node ffbila/bila.mjs tts nu phien.bila nu.wav
```

## Phạm vi khả nghịch

Mỗi phiên liên kết một UUID với đúng một nguồn và một chuỗi chữ. Hai bản ghi cùng lời vẫn có hai ID. STT có thể nghe sai và TTS không phục hồi chất giọng gốc. Không suy ra bản thu từ văn bản, không đồng nhất độ chính xác STT với khả năng phục hồi tệp.

BILA1 gồm magic BIL1, độ dài JSON uint32 LE, JSON UTF-8, SHA-256 của JSON (32 byte) rồi nguồn nguyên byte. JSON lưu SHA-256 nguồn, chữ gốc kể cả BOM, dạng CVNSS và Base27. Trit dựng lại bằng project. decodeDigits và decodeTrits trong archive.mjs trả CVNSS. Cần giữ chữ gốc để phục hồi chính tả và Unicode ngoài miền chuẩn. Kiểm tra băm phát hiện hỏng, không xác thực tác giả. Giữ codec 5.1 và profile B27-BYTEPAIR-v1 khi đọc bản này.

WAV do Studio tạo mang header BILA1 trong chunk RIFF bila cuối tệp, không nhân đôi PCM. Mã băm tính trên WAV trước khi thêm chunk và sửa chiều dài RIFF. Khôi phục bản thu đầu vào từ .bila bằng restore, lấy chữ từ WAV bằng text. Với WAV có metadata, stt lưu toàn bộ WAV đó làm nguồn mới.

## Kiểm thử

```bat
node --test ffbila/test.mjs ffbila/archive.test.mjs
node ffbila/check-models.mjs studio
node ffbila/check-models.mjs bkai
```

Lệnh đầu dùng dữ liệu kiểm thử và phản hồi giả lập cho engine. Hai lệnh sau cần bộ giọng thật và engine STT tương ứng. Mỗi lần chạy tạo thư mục bila-check- riêng, ghi hai WAV, kiểm tra nguồn, đưa WAV chưa nhúng vào STT, hiển thị lời thực nhận và lưu .bila. Nghe lại từng WAV trước khi kết luận chất lượng. Không dùng hai mẫu này để suy ra WER tổng quát.
