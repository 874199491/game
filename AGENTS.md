# 青屿港开发说明

处理这个目录的游戏开发任务时，先参考 .agents/skills/router/SKILL.md，按实际任务选择相关资料。当前版本用自绘 Canvas 2D，微信端请参考 router/references/custom-engines.md 并以本项目实际代码为准。

- bay.html 包含网页版与共享逻辑。运行 node sync.cjs 会生成 wechat/core.js。微信端触摸和界面位于 wechat/game.js。
- 改动后运行 node tests/verify.cjs。脚本使用模拟 wx 和 Canvas 调用，验证横屏安全区、触摸、补给、暂停、恢复与地图缓存。它只统计本机脚本执行时间与画布指令，不代表真机帧率。
- 测试以固定种子运行繁忙港区，预热 60 帧后采样 420 帧。比较性能时保持相同的设备尺寸、路线、缓存设置和采样长度。
- 启动入口为 game.js 中的 boot。触摸回调驱动 port，tick 通过 requestAnimationFrame 更新 core，paint 绘制交互界面。wx.onHide 暂停执行，wx.onShow 调整尺寸并重置时钟。
- 技能目录与 tests 均留在 wechat 目录外。可用 skills-lock.json 还原项目级开发资料。
