# TARDIS Talk — Personal Fan Edition (v0.7.0-framework-preview)

> 本项目是由个人粉丝制作的免费、非商业性同人软件，与 BBC、BBC Studios 及《神秘博士》官方不存在任何关联或授权关系。原作相关知识产权归各自权利人所有。
>
> An unofficial, free, non-commercial fan project. Not affiliated with, endorsed by, or licensed by BBC or BBC Studios. Original franchise rights belong to their respective owners.

**开发预览版：三家语音引擎已编写适配代码；礼物版已通过构建，框架版仍需浏览器及真实语音通话验证。请勿视作稳定发布。**

这是为个人同人体验设计的模拟来电网页。保留随机冒险来电、博士与其他联系人、自定义普通人联系人、关系记忆、像素头像、通话视觉效果及钓鱼小游戏。不是官方游戏，也不提供真实电话号码或公共聊天服务。

## 创造自己的世界 / Build your own world

《神秘博士》仍是完整默认世界。此框架预览版额外提供原创示例 Night Station，允许创作者基于相同来电、语音、记忆、好感度、礼物和库存模块开发自己的版本。它不是网页内的世界切换器。

- [中文世界包开发指南](docs/WORLD_CREATION.md)
- [编程 AI 接手说明](AGENTS.md)
- [默认世界包](worlds/doctor-who/)
- [原创世界模板](worlds/template/data.mjs)
- [框架结构](docs/ARCHITECTURE.md)

把此分支的源码交给编程 AI，要求它先读 AGENTS.md，再复制模板并改写人物、剧情、物品、语言和视觉主题。不要从零重写语音引擎。具体同人权利与许可请自行确认。本项目暂未正式授予开源许可证，第三方作品权利不属于项目作者。

## 礼物系统

原有18种道具（12种普通，6种角色专属稀有）、库存、回赠与好感度。打开 Gift Locker；收发记录随浏览器保存，虚拟道具不会产生真实交易。不同世界的存档在框架版中独立命名；默认博士世界沿用旧存储键。

## 使用方式：每个人自己的独立部署

- 自行下载源码或 Fork 仓库，自行运行或部署。
- 自己申请所选供应商的 API Key，自行承担模型费用；必须符合供应商的可用地区、年龄及服务条款。
- 不需要向项目作者注册、付款、提交 Key 或上传聊天记录。
- 浏览器连接所选供应商的实时语音服务；音频、转录及提供给模型的角色上下文会交由该供应商处理。关系和联系人记忆保存在本浏览器，不等于完全离线或不向模型发送内容。
- 原版浏览器长期 Key 已改为服务端环境变量 + 独立个人访问口令 + 单次短期 Live Token。旧 Key 不再从 localStorage 读取。

## A. 本地使用（Node.js 22+）

1. GitHub → Code → Download ZIP，解压，进入项目根目录。
2. 运行 `npm install`（预览分支已移除与新版 SDK 不匹配的旧锁文件，首次安装会生成新的 package-lock.json）。
3. 复制 `.env.example` 为 `.env.local`。根据下方语音引擎配置表填写自己选用的供应商密钥（不必申请所有供应商）。
4. 本地终端生成独立访问口令：

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

将结果填入 `TARDIS_ACCESS_TOKEN`，不要与 Gemini Key 相同，不要分享。

5. 运行 `npm run dev`，打开 http://localhost:3000 。本地开发服务器仅绑定 127.0.0.1。
6. 点击身份头像或 Settings 中的 SET ACCESS，输入自己的 **TARDIS_ACCESS_TOKEN**（不是 Gemini Key），在首页选择语音引擎，允许麦克风，拨打或接听模拟来电。口令只保留在当前页面内存，刷新需重新输入。

## B. 部署自己的私人网页（Vercel）

1. Fork 本项目，Vercel → Add New → Project → Import 自己的仓库。请选择包含本预览代码的分支。
2. 使用 Vite 框架，Node.js 22+，安装命令 npm install、构建命令 npm run build、输出 dist。
3. 在项目 Settings → Environment Variables 添加个人访问口令及选用引擎的变量（不要加 VITE_ 前缀）：

| 变量 | 用途 |
| --- | --- |
| GEMINI_API_KEY | 自己的正式 Gemini 密钥，只留服务端 |
| TARDIS_ACCESS_TOKEN | 自己生成的随机个人口令，至少32字符 |
| GEMINI_LIVE_MODEL | 可选，默认 gemini-4-live |
| OPENAI_API_KEY | OpenAI API 密钥（不是 ChatGPT 会员） |
| OPENAI_REALTIME_MODEL | 可选，默认 gpt-realtime-2.1 |
| DASHSCOPE_API_KEY | 阿里云百炼 API 密钥（北京地域） |
| DASHSCOPE_WORKSPACE_ID | 北京地域业务空间 ID |
| QWEN_REALTIME_MODEL | 可选，默认 qwen3.8-omni-flash-realtime |

只需设置一种引擎及共用的 TARDIS_ACCESS_TOKEN；设置多种即可在首页切换。

4. **在使用正式密钥前**，开启 Deployment Protection，使用 Vercel Authentication / All Deployments（包括 Production），确认未授权访问者无法访问。若账号方案不支持该设置，优先本地使用；不要将私人实例当作公共服务开放。
5. 部署或重新部署，通过自己的 HTTPS 地址访问，在头像中填写 TARDIS_ACCESS_TOKEN，接听测试来电。
6. 在 Google 项目设置额度和账单提醒，勿公开自己的部署地址、口令、密钥或令牌。账单提醒不是绝对费用上限。

只部署 dist 到 GitHub Pages 等纯静态平台无法调用 `/api/live-token`；本版需要自有服务端函数，但不需要作者的服务器或账号系统。

## Qwen WebSocket 私人测试模式

千问默认改为同源 WebSocket 中转（仅 HTTPS Vercel 部署，需 Fluid compute 支持 WebSocket）。原 WebRTC 路径保留：网址追加 `?qwenTransport=rtc` 即可切回。仍使用原有北京业务空间、服务端 API Key 和个人访问口令，无需申请新凭证。

音频在浏览器采集后转成 16 kHz 单声道 PCM，经私人 Vercel Function 转发给千问，返回 24 kHz PCM 播放。使用服务器端鉴权、同源检查、消息尺寸与速率限制，以及四分钟服务端会话上限。语音数据、上下文及字幕会经过自己的 Vercel 服务和阿里云；不主动记录内容。请保留部署保护。Vercel 中转会额外消耗 Functions 资源，模型调用按原供应商价格计费。

此分支是独立语音诊断版，尚未合并小游戏改动；图片、工具调用和游戏事件转发未启用。普通 Vite 本地开发不提供此 WebSocket 服务；需支持 Node HTTP server upgrade 的部署环境。真实连接、音色、字幕、打断及移动端播放必须实际测试。\n\n## 语音引擎（开发预览）

| 引擎 | 官方申请/文档 | 通话方式 | 当前限制 |
|---|---|---|---|
| Gemini | [AI Studio](https://aistudio.google.com/apikey) | Live WebSocket + 单次令牌 | 原版图片、工具及小游戏逻辑保留，待复测 |
| OpenAI | [API keys](https://platform.openai.com/api-keys) | Realtime WebRTC | 图片及 sendPhoto 暂未适配；游戏事件仅空闲时发送 |
| 通义千问 | [阿里云百炼](https://help.aliyun.com/zh/model-studio/realtime) | Qwen Omni WebRTC | 仅北京地域接口；图片、sendPhoto、小游戏语音解说暂未适配 |

三家均须实测连接、主动开口、双向音频、字幕、打断及挂断。普通文本模型、普通 TTS 或 ChatGPT Plus 订阅不能替代 Realtime API。仅在供应商授权地区与服务条款允许的条件下使用。音色采用官方预设，不克隆演员声音。豆包尚未接入。

## 技术说明

`POST /api/live-token` 验证独立口令后，使用服务端 Key 向 Gemini 请求单次使用的短期令牌（1分钟内启动、10分钟有效期，限定 Live 模型与音频输出）。浏览器用令牌直连 Live API v1beta。客户端设置8分钟通话计时限制；不作为服务端计费硬上限。旧文字代理 `/api/chat` 已停用。不记录或返回上游错误中的密钥。跨站请求被拒绝，接口无开放 CORS。

OpenAI 和千问使用 `/api/realtime-sdp`：个人服务端验证口令、与固定供应商地址交换 SDP，浏览器通过 WebRTC 直接传输音频，不经过作者服务器。OpenAI 和千问与 Gemini 共享原有角色、关系记忆与来电逻辑，模型音色独立映射。客户端八分钟计时不是硬性账单上限。

官方文档：[OpenAI WebRTC](https://developers.openai.com/api/docs/guides/realtime-webrtc) · [阿里云 WebRTC](https://help.aliyun.com/zh/model-studio/omni-realtime-webrtc-access)。

API Key、访问口令、.env.local 不得提交到 GitHub。第三方模型调用受供应商规则与费用约束。请勿上传未获同意的第三人声音、图片或其他个人信息。随机来电依赖网页打开及浏览器运行，关闭网页后不会主动推送通知。

官方资料：[Gemini Live](https://ai.google.dev/gemini-api/docs/live) · [Ephemeral tokens](https://ai.google.dev/gemini-api/docs/ephemeral-tokens) · [Vercel Deployment Protection](https://vercel.com/docs/deployment-protection)

## 验证清单（发布前）

- npm install / npm run build 成功，重新生成并提交锁文件。
- 未配置环境变量时接口返回 503；无口令/错误口令返回 401；GET 返回 405；跨站请求返回 403。
- 正确口令获得短期令牌；浏览器构建产物中不含正式 Key。
- 实测博士先开口、双向语音、打断、挂断释放麦克风、再次接通、移动端、图片及小游戏。
- 检查模型与音色可用性、账单、部署保护及官方同人政策。

## 权利说明

代码与角色素材不等同于原作授权。仅提供非商业粉丝交流与个人体验；不提供原剧片段、原声、演员克隆声音或官方授权证明。请勿暗示官方关联。尚未选择代码开源许可证，第三方知识产权不属于项目作者可授权范围。正式公开推广前建议进一步确认权利人对 AI 互动同人软件的许可范围。
