# the-cat-dalin

[**和大林玩 · Pet Dalin**](https://hreyulog.github.io/the-cat-dalin/)

大林是一只灰白虎斑猫，四只白袜子，鼻梁上有一道白。2018 年 6 月 13 日，它来到了家里。

点左上角的「关于大林」，可以看大林的故事和歌曲介绍。在猫身上轻轻划过，试试揉耳尖、挠下巴、碰肉垫或顺着背毛撸。大林会眯眼、歪头、摆尾巴。音乐和呼噜声默认关闭，可以分别打开。切换中英文不会打断播放。

Dalin is a gray and white tabby with four white socks. Tap **EN** to switch languages, then **Meet Dalin** for the story and song credits. Try rubbing a cheek or scratching under the chin. Tap **Music** or **Purr** to turn each sound on or off.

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

用支持 WebGL 2 的浏览器访问。项目没有后端、外部字体或 CDN 依赖。亲密度只保留在当前页面，语言偏好保存在浏览器本地。支持分段请求的服务器按需加载音乐，其他服务器会提前缓存音轨以支持拖动进度。

在项目根目录执行以下命令，打开 [本地页面](http://127.0.0.1:8000/)。

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

GitHub Pages 可直接从 `main` 分支的 `/ (root)` 发布，无需安装依赖或编译。

## 模型与交互 · Model and interaction

坐姿、眼睛、鼻梁白斑、灰色背纹和尾环参考了家猫照片。头部经过手工塑形，后颈与肩背采用共边网格，遮挡处根据其他视角补全。仓库不包含原始家庭照片或原始视频。

- `cat.glb` 和 `studio.bin` 是配套的模型、光照与取景数据，更新时需一起更换。
- `app.js` 使用 WebGL 2 渲染模型，并根据触摸点下方的三维表面判断部位。
- `motion.js` 控制呼吸、眨眼、耳朵、爪尖和尾巴的动作。`purr.js` 在本地合成呼噜声。
- `index.html`、`style.css` 和 `dalin.js` 负责界面、语言切换、介绍、音乐播放和减少动态效果偏好。

## 许可 · License

代码与模型采用 [MIT + NO CLAUDE License (MITNC-1.0)](LICENSE)，明确排除 Anthropic, PBC 及条款中列出的关联方和代表。音乐和封面另行保留权利，见 [媒体说明](MEDIA.md)。

The code and 3D model use [MITNC-1.0](LICENSE), which excludes Anthropic, PBC and the parties specified therein. The song and cover are excluded from that grant. See [media credits and rights](MEDIA.md).

[许可模板来源 · License template](https://github.com/the-shop/mitnc/blob/main/versions/MITNC-1.0/LICENSE)
