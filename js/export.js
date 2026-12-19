// Xuất ảnh PNG từ HTML báo giá và gửi qua bảng chia sẻ của iPhone (Zalo, Lưu ảnh...).

// Dựng ảnh trong một khung ẩn, rộng đúng 390px, độ nét gấp 3 (ảnh rộng 1170px)
export async function renderBlob(paperEl) {
  if (!window.html2canvas) throw new Error('Thiếu thư viện tạo ảnh');
  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;left:-10000px;top:0;width:390px;z-index:-1;';
  const clone = paperEl.cloneNode(true);
  clone.removeAttribute('id');
  clone.style.transform = 'none';
  host.appendChild(clone);
  document.body.appendChild(host);
  try {
    await Promise.all([...clone.querySelectorAll('img')].map((img) => (img.complete ? null : new Promise((r) => { img.onload = img.onerror = r; }))));
    const canvas = await window.html2canvas(clone, { scale: 3, backgroundColor: '#ffffff', useCORS: true, logging: false });
    return await new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('Không tạo được ảnh'))), 'image/png'));
  } finally {
    host.remove();
  }
}

// Phải gọi ngay trong lúc bấm nút (iPhone yêu cầu) nên blob cần được tạo sẵn
export async function shareBlob(blob, filename, preferShare = true) {
  const file = new File([blob], filename, { type: 'image/png' });
  if (preferShare && navigator.canShare && navigator.canShare({ files: [file] })) {
    await navigator.share({ files: [file] });
    return 'shared';
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
  return 'downloaded';
}

export async function exportPng(paperEl, filename, preferShare = true) {
  const blob = await renderBlob(paperEl);
  return shareBlob(blob, filename, preferShare);
}
