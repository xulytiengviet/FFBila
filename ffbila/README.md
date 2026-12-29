# FFBila 0.1.0 · SDK giọng nói tiếng Việt

Chạy các lệnh từ thư mục `ffbila/`. Cần Node.js 22+ và FFmpeg trong PATH cho STT và kiểm thử. Không cần npm install.

```sh
node cli.mjs encode "Việt"
node --test test.mjs
python -m http.server 8080 --bind 127.0.0.1
```

Mở [phòng thử](http://127.0.0.1:8080). Trang dùng Web Speech của trình duyệt, cần quyền micro và giọng vi-VN cho chức năng tương ứng. Trình duyệt có thể dùng dịch vụ mạng. SDK bên dưới dùng các tiến trình tại máy. FFBila không tự tải mô hình.

## Hai chiều dùng chung

- STT nhận tệp cục bộ qua FFmpeg, chuyển thành mono Float32 LE 16 kHz theo luồng, gửi tới TinyASR tiếng Việt rồi thêm mốc thời gian từng từ vào gói biểu diễn.
- TTS nhận chuỗi hoặc gói STT. SDK giải vòng và CVNSS, đối chiếu với bản NFC trước khi gửi Quốc ngữ cho CIT hoặc Backbone. Nếu khác, dùng bản NFC. Ví dụ chuỗi gốc “Vidf” có thể bị hiểu là “Việt”.
- Lớp trit biểu diễn chữ. Việc nhận dạng âm thanh và tạo dạng sóng vẫn do mô hình ngoài đảm nhiệm. Các trường text, words và mã chuyển đổi đều có thể chứa dữ liệu riêng tư.

```js
import {recognize, synthesize} from './voice.mjs'
import {writeFile} from 'node:fs/promises'
const packet = await recognize('thu.wav')
console.log(packet.text, packet.words)
const {wav} = await synthesize(packet, {engine:'cit', voice:'Minh Đức'})
await writeFile('doc-lai.wav', wav, {flag:'wx'})
```

## Đọc thành WAV

Mở [CIT Voice Studio](https://github.com/Cuongyd196/cit-voice-studio), chọn và tải mô hình hỗ trợ tiếng Việt trong ứng dụng. Tra voice_id thực tế ở [danh sách giọng](http://127.0.0.1:8001/voices). Nếu bật xác thực, đặt biến môi trường CIT_API_KEY. Dùng giọng có quyền sử dụng. Với [Backbone](https://github.com/xulytiengviet/Backbone), khởi động dịch vụ có mô hình thật trước khi gọi.

```sh
node cli.mjs tts cit "Minh Đức" cit.wav "Tôi yêu tiếng Việt."
node cli.mjs tts backbone - backbone.wav "Xin chào Bến Tre!"
```

CIT dùng POST /api/tts/generate trên cổng 8001. Backbone dùng POST /v1/tts trên cổng 8765, dấu trừ chọn giọng mặc định, giới hạn 240 ký tự Unicode mỗi lượt. SDK chỉ nhận WAV tối đa 128 MiB. Không ghi đè tệp. Ghi rõ giọng do AI tạo khi công bố.

## Nhận dạng tệp với TinyASR

Ví dụ Linux x86-64 hoặc WSL2, cần Rust hỗ trợ edition 2024 và trình biên dịch C. Đặt [voice](https://github.com/cryptofundsasia-code/voice) bên ngoài kho FFBila. Thay đường dẫn ASR và VAD bằng tệp thật của cùng bản TinyASR, chọn mô hình chứa mã vi.

```sh
git clone --depth 1 https://github.com/cryptofundsasia-code/voice ../../voice
cargo build --manifest-path ../../voice/Cargo.toml --release --features c-api
cc -O2 -I../../voice/include tiny-vi.c ../../voice/target/release/libtinyasr.a -ldl -lpthread -lm -o tiny-vi
export FFBILA_ASR=/models/vi.tzf
export FFBILA_VAD=/models/silero.vad
node cli.mjs stt thu.wav > thu.json
```

FFBILA_BRIDGE có thể trỏ đến đường dẫn tuyệt đối của tiny-vi. Trên Windows dùng bản biên dịch cho Windows hoặc chạy cả chuỗi trong WSL2. Chỉ xử lý tệp tin cậy. Chia bản ghi dài trước khi vượt 8 MiB JSON nhận dạng hoặc 65.536 đơn vị UTF-16 văn bản một lượt.

## Quy ước số

Theo [CVNSS4.0-CIR](https://github.com/xulytiengviet/CVNSS4.0-CIR), mỗi byte UTF-8 của CVNSS tách thành thương và dư khi chia 27. Bảng chữ số gồm 0–9 và A–Q. Mỗi chữ số d có ba trit, từ cao đến thấp, bằng ba chữ số cơ số 3 của d trừ 1 ở từng vị trí. Ô vòng bằng (28d + 81p) mod 108, với pha p lần lượt 0 và 1 trong cặp. Kiểm tra pha và miền byte khi giải mã.

Ví dụ **Việt** → **Vidf** → **353O3J3L** → 24 trit. Vòng tương ứng là [84, 5, 84, 105, 84, 73, 84, 21]. Hàm dotIR(packet, x) trong core.mjs tạo JSON bila.dot.v1 cho [BilaRuntime](https://github.com/xulytiengviet/BilaRuntime), cần một số INT8 ứng với mỗi trit.

## Phạm vi kiểm thử

Bộ thử kiểm tra 108 ô, sáu thanh, ngoại lệ giải mã, giao thức HTTP, FFmpeg thật với bộ nhận dạng giả lập và logic giao diện với DOM mô phỏng. Cầu C đã kiểm tra biên dịch với tinyasr.h. Chưa đo WER, tốc độ, chất lượng giọng, hoặc xác nhận mô hình chạy xuyên suốt trên Windows. Xem [giấy phép](THIRD-PARTY-NOTICES.md).
