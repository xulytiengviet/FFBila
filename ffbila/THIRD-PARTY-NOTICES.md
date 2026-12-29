# Ghi công và phạm vi giấy phép

Mã mới của FFBila trong thư mục này áp dụng [Apache License 2.0](LICENSE). Các thành phần dưới đây giữ giấy phép riêng. Không có trọng số, trình cài đặt, thư viện TinyASR hay mã của CIT đi kèm.

- [FFmpeg](../LICENSE.md) giữ giấy phép gốc theo cấu hình biên dịch. FFBila gọi ffmpeg qua tiến trình riêng.
- cvnss.js là CVNSS Bijective Codec 5.1.0-embed, ghi MIT trong tệp do người dùng cung cấp. Bản này bỏ hai phép gán bí danh vào đối tượng CommonJS đã đóng băng, giữ API toàn cục và bảng mã. Tệp gốc không nêu tên chủ bản quyền. Cần đối chiếu thông báo MIT đầy đủ trước khi đóng gói lại.
- [TinyASR và các mô hình trong voice](https://github.com/cryptofundsasia-code/voice) ghi GPL-3.0-or-later. Khi phát hành bản tiny-vi liên kết tĩnh với TinyASR, tuân thủ GPL, bao gồm nghĩa vụ cung cấp mã nguồn tương ứng. Kiểm tra riêng nguồn VAD.
- [CIT Voice Studio](https://github.com/Cuongyd196/cit-voice-studio) © 2026 Cường IT, dựa trên [VieNeu-TTS](https://github.com/pnnbao97/VieNeu-TTS) © 2024–2026 Phạm Nguyễn Ngọc Bảo, Apache-2.0. FFBila gọi HTTP. Tham khảo [NOTICE](https://github.com/Cuongyd196/cit-voice-studio/blob/main/NOTICE) và [thông báo bên thứ ba](https://github.com/Cuongyd196/cit-voice-studio/blob/main/THIRD-PARTY-NOTICES.md).

## Các lựa chọn bên CIT

Đối chiếu giấy phép tại phiên bản tải. Chọn mô hình và giọng trong CIT. Danh sách này không bảo đảm từng mô hình có giọng vi-VN hoặc đã qua thử nghiệm với FFBila.

| Thành phần | Nguồn và điều kiện |
|---|---|
| Supertonic 3 © Supertone Inc. | [OpenRAIL-M](https://huggingface.co/supertone-oss-archive/supertonic-3/blob/main/LICENSE) cho trọng số, [MIT](https://github.com/supertone-oss-archive/supertonic/blob/main/LICENSE) cho mã mẫu. Lưu giấy phép cùng mô hình. Kể cả khi dùng thương mại, phải tuân thủ giới hạn sử dụng, gồm tránh mạo danh thiếu đồng ý, gian lận và tin giả gây hại. Công bố rõ nguồn gốc AI. Đọc toàn văn các hạn chế. |
| VieNeu-TTS d3 © Blaze AI | [Apache-2.0](https://huggingface.co/blaze-voice-ai/vienue-v3-turbo-enhanced), dựa trên VieNeu-TTS v3 Turbo © Phạm Nguyễn Ngọc Bảo. |
| ZeroTTS © ZeroWeight AI | [MIT](https://github.com/zeroweight-ai/ZeroTTS/blob/main/LICENSE). |
| Bambu Breeze © Biubiu82 | [Apache-2.0](https://huggingface.co/Achilles822/bambu-breeze), tinh chỉnh từ Kokoro-82M. CIT dùng lại phần chuyển chữ thành âm. |
| Kokoro-82M © hexgrad | [Apache-2.0](https://huggingface.co/hexgrad/Kokoro-82M). Phonemizer và eSpeak NG có điều khoản GPL riêng, xem thông báo của CIT. |

## Dữ liệu âm vị và giao diện

phones.tsv trích ba cột mã, Quốc ngữ và cách đọc của 16.878 mục SEA trong [B27-G2P](https://github.com/xulytiengviet/B27-G2P/blob/main/NOTICE), loại ba cách đọc IPA thực nghiệm. Dữ liệu dẫn xuất từ [SEA-G2P](https://github.com/pnnbao97/sea-g2p) của pnnbao97 tại b98ca19a1365662d70b06bf4e85dd97256629f65, Apache-2.0. CVNSS4.0 do Trần Tư Bình và Kiều Trường Lâm phát triển. Giao diện tải Be Vietnam Pro và IBM Plex Mono từ Google Fonts, có font hệ thống dự phòng.
