# 世界包创作指南 / World creation guide

目标：保留通用的实时语音、随机来电、通讯录、角色关系和礼物系统，用一份可读的数据文件建立自己的私人角色世界。默认《神秘博士》版本不会被替换；你应在自己的 Fork / 分支里制作新世界。

## 1. 最快的方式（交给编程 AI）

复制下列指令：

> 请先阅读 AGENTS.md、docs/ARCHITECTURE.md 和 docs/WORLD_CREATION.md。复制 worlds/template/data.mjs 创建一个新的世界包，不改变默认 doctor-who 包。基于我的人物设定、角色关系和剧情重写世界数据。保留三种实时语音引擎、个人 API 密钥架构、随机来电、好感度、真实礼物库存与存档机制。为每个常驻角色设计专属稀有礼物与随机来电事件。修改 worlds/active-data.mjs 激活新世界，在本地检查效果并执行测试，不擅自部署。所有素材必须是我有权使用的。

例如：你可以提供自己的原创小说人物，也可以在获得相应权利或适用许可的前提下改成其他同人世界。不要复制原剧大段台词、官方图标、原声或演员声音。

## 2. 手动试用完全原创的 Night Station 示例

在自己的分支上打开 worlds/active-data.mjs，取消注释 templateWorld 的 import，将选中的 WORLD 改为 validateWorld(templateWorld)。执行 npm install 和 npm run dev。该示例提供车站管理员、午夜信使、迷路旅客、随机事件、两件专属礼物及原创人物提示词。切回 validateWorld(doctorWho) 即恢复默认世界。不是网页中的一键切换器；需要重新构建。

## 3. 自己创建世界包

复制 worlds/template/data.mjs 后修改以下字段：

| 字段 | 含义 |
| --- | --- |
| id | 唯一世界 ID，使用小写英文、数字和下划线或连字符。不要使用 doctor-who |
| title / subtitle / directoryTitle / notice | 品牌文字及权利说明 |
| primaryContactId / coreContactIds | 默认角色及常驻联系人 |
| characters | 稳定 id、显示名 name、角色 type、模型预设 voiceName、persona 和 scenarios |
| worldPremise / language | 世界观及通话语言 |
| personalAnchorSlots / personalAnchorScenarios | 普通联系人栏及随机情境 |
| status / gameAffinityIds | 联系人状态提示及小游戏好感度加成对象 |
| gifts | 物品 id、name、英文 en、icon、category、rare、专属 favorite |
| theme | 标题强调色 accent 与供进一步扩展使用的 secondary |

角色 type 沿用现有类型 LEGACY / EARTH / VIP / VILLAIN / DOCTOR，推荐普通新世界使用 LEGACY 和 EARTH。每个角色至少一个原创情境。稀有礼物必须指定有效的常驻联系人 ID；普通物品各初始1件，稀有初始0件。worlds/active-story.ts 默认使用通用提示词构造器及世界包人物；如果需要复杂的多路线剧情，可在自己的包里实现额外 story 模块并接入该适配入口。

## 4. 哪些东西还需要自己改？

目前已抽离世界数据、默认剧本与人物提示词、库存引擎和存档命名空间，通用来电/语音/记忆逻辑仍主要在 App.tsx 与 services。界面结构、像素头像、色彩类名、钓鱼小游戏和部分 TARDIS 文案仍复用现有界面。原创模板会替换标题、目录、声明、常驻角色、剧情、礼物和随机来电，隐藏蓝盒背景，并使用通用图片/游戏伙伴选择；完整 UI 换皮、其他游戏和独立资产包需要继续开发。不同语音供应商有不同能力限制。

## 5. 测试

npm run test:gifts
npm run test:worlds
npm run build

本地打开页面，验证通话对象、随机事件、礼物库存、送出扣减、回赠增加、好感度以及刷新后的数据。不同世界的 App 本地存储按 ID 隔离；默认博士世界继续读旧键。不要为迁移世界而删除存档。使用自己的 API 密钥做真实语音验收；只安装依赖或构建不会触发模型计费。

## 6. 发布

遵循个人独立部署方式。不要提交 API Key。保留默认同人声明，不暗示官方授权。世界包作者自行处理所用内容的权利。源码目前可查看，但尚未确定正式开源许可证；如需公开再分发或正式授权，请先明确代码许可及第三方素材的排除范围。
