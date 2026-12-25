// 計算貼合影片比例的視窗大小與位置（純計算，不碰視窗）。
// b：目前視窗；area：所在螢幕；ratio：影片寬／高；bar：影片以外的寬高；min：視窗最小尺寸
// by：'width' 保留寬度、'height' 保留高度；不指定時，比例差很多（例如換成直式影片）就保留面積
function fitBounds({ b, area, ratio, bar, min, by }) {
  const w0 = Math.max(1, b.width - bar.w), h0 = Math.max(1, b.height - bar.h);
  let w = w0;
  if (by === 'height') w = h0 * ratio;
  else if (!by && Math.abs(Math.log(ratio * h0 / w0)) > Math.log(1.3)) w = Math.sqrt(w0 * h0 * ratio);
  const least = Math.max(min.w - bar.w, (min.h - bar.h) * ratio);
  const most = Math.min(area.width - bar.w, (area.height - bar.h) * ratio);
  w = Math.min(Math.max(w, least), most);
  const width = Math.round(w + bar.w), height = Math.min(area.height, Math.round((width - bar.w) / ratio + bar.h));
  // 靠近哪一邊就固定哪一邊，貼在螢幕角落的視窗不會跑掉
  const right = area.x + area.width - (b.x + b.width) < b.x - area.x;
  const bottom = area.y + area.height - (b.y + b.height) < b.y - area.y;
  let x = right ? b.x + b.width - width : b.x, y = bottom ? b.y + b.height - height : b.y;
  // 原本整個在螢幕裡的，調整後也不能跑出去；使用者故意拖出去一部分的就不管
  if (b.x >= area.x && b.x + b.width <= area.x + area.width) x = Math.min(Math.max(x, area.x), area.x + area.width - width);
  if (b.y >= area.y && b.y + b.height <= area.y + area.height) y = Math.min(Math.max(y, area.y), area.y + area.height - height);
  return { x, y, width, height };
}
module.exports = { fitBounds };
