// 備援按鍵偵測的獨立程序：就算系統呼叫卡住或當掉，主程式也不受影響。
const { Poller } = require('./native');
const poller = new Poller(id => process.parentPort.postMessage(id));
process.parentPort.on('message', e => poller.set(e.data));
