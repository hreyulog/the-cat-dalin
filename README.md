# the-cat-dalin

[**和大林玩 · Pet Dalin**](https://hreyulog.github.io/the-cat-dalin/)

大林是一只灰白虎斑猫，四只白袜子，鼻梁上有一道白。2018 年 6 月 13 日，一群来自中亚的邻居小朋友把他送给了现在的家人。

点「逗猫」让大林歪头、打招呼、蹭脸或甩尾巴。反复点「侧脸」可以切换左右两边的斜侧面和正侧面。点左上角的「关于大林」，可以看大林的故事和歌曲介绍。在猫身上轻轻划过，试试揉耳尖、挠下巴、碰肉垫或顺着背毛撸。大林会眯眼、歪头、摆尾巴。音乐和呼噜声默认关闭，可以分别打开。切换中英文不会打断播放。

Dalin is a gray and white tabby with four white socks. Tap **Play** to try four actions, or **Side** repeatedly to see both profiles. Tap **EN** to switch languages, then **Meet Dalin** for the story and song credits. Try rubbing a cheek or scratching under the chin. Tap **Music** or **Purr** to turn each sound on or off.

| 操作 · Action | 触屏或鼠标 · Touch or mouse | 键盘 · Key |
| --- | --- | --- |
| 摸猫 · Pet | 触摸或轻划 · Tap or stroke | Space |
| 转动 · Rotate | 拖动空白处 · Drag the background | ↑ ↓ ← → |
| 缩放 · Zoom | 双指捏合或滚轮 · Pinch or scroll | + / - |
| 视角 · Views | 点底部按钮 · Choose a view | 1–6 |
| 复位 · Reset | 点复位 · Reset | Esc / 0 |
| 呼噜声 · Purring | 呼噜 · Purr | M |
| 背景音乐 · Soundtrack | 音乐 · Music | B |
| 语言 · Language | EN / 中 | L |
| 介绍 · Story | 关于大林 · Meet Dalin | I |

## 小喵喵的晚安梦 · Little Kitty’s Goodnight Dream

一首约三分钟的摇篮曲，陪一只小猫在梦里游过海底，飞过云端，再回到亮着灯的家。

- 作词、作曲 · Lyrics and music by **hreyulog**
- 编曲 · Arranged by **Suno**

音轨与封面来自作者提供的视频。开始播放后可以在介绍页拖动进度条。暂停后再打开会从原处续播，播完自动循环。

## 运行 · Run

用支持 WebGL 2 的浏览器访问。模型、字体和音乐均在本地加载。亲密度只保留在当前页面，语言偏好保存在浏览器本地。仅在主动播放音乐后下载音轨，优先加载 3D 模型。

在项目根目录执行以下命令，打开 [本地页面](http://127.0.0.1:8000/)。

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

GitHub Pages 可直接从 `gh-pages` 分支的 `/ (root)` 发布，无需安装依赖或编译。

## 模型与交互 · Model and interaction

坐姿、眼睛、鼻梁白斑、灰色背纹和尾环参考了家猫照片。头部经过手工塑形，后颈与肩背采用共边网格，遮挡处根据其他视角补全。仓库不包含原始家庭照片或原始视频。

- `cat.glb` 和 `studio.bin` 是配套的模型、光照与取景数据，更新时需一起更换。
- `app.js` 使用 WebGL 2 渲染模型，并根据触摸点下方的三维表面判断部位。
- `motion.js` 控制呼吸、眨眼、耳朵、爪尖和尾巴的动作。`purr.js` 在本地合成呼噜声。
- `index.html`、`style.css` 和 `dalin.js` 负责界面、语言切换、介绍、音乐播放和减少动态效果偏好。

## 访客统计 · Visitor counts

仅在 `https://hreyulog.github.io/the-cat-dalin/` 和同目录的 `index.html` 启用。点「关于大林」查看本页的估算访客数与浏览次数。页面首次可见时请求一次[不蒜子](https://busuanzi.9420.ltd/)的统计接口，仅使用页面级数据。链接参数和片段、互动内容与音乐播放记录不会随请求发送。第三方服务能接收 IP、浏览器信息及固定页面地址。网站不会为统计存储访客标识，不加载第三方脚本。浏览器声明 DNT 或 GPC 时跳过。服务不可用时计数显示为破折号。

Only this GitHub Pages project counts visitors and page views. The external counting service receives the canonical page URL, IP address and browser information. Visitor totals are estimates. Model rendering, audio and gestures work independently.

## 许可 · License

代码与模型采用 [MIT + NO CLAUDE License (MITNC-1.0)](LICENSE)，明确排除 Anthropic, PBC 及条款中列出的关联方和代表。音乐和封面另行保留权利，见 [媒体说明](MEDIA.md)。

The code and 3D model use [MITNC-1.0](LICENSE), which excludes Anthropic, PBC and the parties specified therein. The song and cover are excluded from that grant. See [media credits and rights](MEDIA.md).

[许可模板来源 · License template](https://github.com/the-shop/mitnc/blob/main/versions/MITNC-1.0/LICENSE)

## V6.1 兼容性更新

保留 V6 的原始 cat.glb、studio.bin、motion.js 与音乐。初次加载使用 gzip 无损分段资源（解压后与原版 GLB 完全一致），浏览器不支持 gzip 解压时直接使用原文件。每段有长度检查、下载停滞超时和最多两次重试。兼容模式仅降低渲染像素、抗锯齿和高分辨率贴图的 GPU 占用，不改变几何和动画。访客统计仍只在 GitHub 正式网址启用。
