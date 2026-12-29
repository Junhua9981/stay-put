# stay-put

讓網頁小遊戲在 Threads 內建瀏覽器裡，往下拖也不會縮小或關閉視窗。零依賴，gzip 後約 1.2 KB。

[試玩示範](https://stay-put-spike.pages.dev/demo/)（請從 Threads 點開）｜[English](#english)

## 用法

把這一行放進 `<head>`：

```html
<script src="https://cdn.jsdelivr.net/gh/Junhua9981/stay-put@v0.1.0/dist/auto.js"></script>
```

這樣就好了。Phaser、Unity 等引擎匯出的網頁也是加在同一個位置。

### 請 AI 幫你加

> 在我的網頁遊戲 `<head>` 最前面加上 `<script src="https://cdn.jsdelivr.net/gh/Junhua9981/stay-put@v0.1.0/dist/auto.js"></script>`，避免 Threads 內建瀏覽器往下拖時縮小視窗。需要兩指同時按的按鈕，請把 `click` 改成 `pointerdown`。

### 用 npm 安裝

還沒發布到 npm registry，可以先從 GitHub 安裝：

```sh
npm i github:Junhua9981/stay-put#v0.1.0
```

```js
import { stayPut } from 'stay-put';

const guard = stayPut();
guard.check();   // 目前有沒有離開頁面頂端
guard.release(); // 移除所有監聽和樣式
```

| 選項 | 預設 | 說明 |
|---|---|---|
| `surface` | 整頁 | 只在這個元素或選擇器裡攔截手勢。頁面本身要能捲動時使用 |
| `block` | `true` | 攔截 `touchmove`，避免滑完馬上點時漏掉點擊 |
| `debug` | `false` | 保護沒生效時在 console 警告 |

用 script 標籤時，寫成 `data-surface="#game"` 和 `data-debug`。

## 原理

Threads 在頁面停在最頂端時，會把往下的拖曳當成關閉手勢。stay-put 讓頁面多出 2px，並停在 1px 的位置，所以頁面不會處在頂端。

只對 `touchmove` 呼叫 `preventDefault()` 沒有用：在下表的 iPhone 上，視窗還是會縮小。

## 實測

| 裝置 | App | 沒裝 | 有裝 |
|---|---|---|---|
| iPhone 14，iOS 26.6 | Threads 460 | 會縮小 | 下拖 51 次，縮小 0 次 |
| 小米 8，Android 10 | Threads 460 | 下拖 16 次，沒有重現問題 | 尚未測試這個版本 |

Instagram、Facebook、LINE 還沒測。歡迎用[檢查頁](demo/check.html)測完後開 issue 回報。

## 限制

- 擋不了左右滑關閉、標題列下拉和關閉鈕。玩家永遠可以離開。
- 遊戲放在 iframe 裡時，最外層的頁面也要裝。
- 畫面會往上移 1px。
- 只在主要輸入是觸控的裝置上啟用。
- 瀏覽器不會替兩指同時點送出 `click`，和有沒有裝 stay-put 無關。雙手操作的按鈕請用 `pointerdown`。
- Meta 沒有公開這個手勢的規則，Threads 改版後可能失效。

## 致謝

[onholdlab](https://github.com/onholdlab/crossroad) 和 [dot-lab](https://github.com/dot-connects/dot-lab) 先在自己的遊戲裡找到並公開「讓頁面離開頂端」的做法。stay-put 是重新撰寫的版本，沒有使用他們的程式碼。

## 開發

```sh
npm install
npx playwright install chromium
npm test
```

`dist/` 有提交進 repo，因為 CDN 直接讀取它。改完原始碼要一起提交。

---

## English

Stops the Threads in-app browser from shrinking or closing your web game when players drag down. No dependencies, about 1.2 KB gzipped.

Add one line to `<head>`:

```html
<script src="https://cdn.jsdelivr.net/gh/Junhua9981/stay-put@v0.1.0/dist/auto.js"></script>
```

Or install from GitHub (not on the npm registry yet):

```sh
npm i github:Junhua9981/stay-put#v0.1.0
```

```js
import { stayPut } from 'stay-put';
const guard = stayPut({ surface: '#game' }); // every option is optional
guard.release();
```

**How it works.** When a page sits at the very top, Threads treats a downward drag as "close". stay-put gives the page 2px of scroll room and rests it at 1px. Cancelling `touchmove` alone did not help on the iPhone below; it is on by default because it keeps taps from being lost right after a swipe (`block: false` turns it off).

**Tested.** iPhone 14, iOS 26.6, Threads 460: 51 downward drags, no shrinking. A Xiaomi Mi 8 on Android 10 never showed the problem, so Android protection is unproven. Instagram, Facebook and LINE are untested.

**Limits.** It cannot stop sideways swipes, header drags or the close button. If the game runs in an iframe, the top page needs it too. Content shifts up by 1px. Browsers do not fire `click` for two-finger taps, so use `pointerdown` for two-thumb controls. Meta does not document this gesture, so a Threads update may break it.

**Credits.** [onholdlab](https://github.com/onholdlab/crossroad) and [dot-lab](https://github.com/dot-connects/dot-lab) found and published the off-the-top technique first. This is an independent implementation.

## License

[MIT](LICENSE)
