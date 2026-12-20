# BioFusion · 生理状态整合

开发预览 v0.3.0。基于 Bodycord 2.8 与 BS BioTracker 1.7.5 的固定提交。
本项目提供一个统一入口、跨原版存档只读角色概览、单引擎运行模式和保留原版界面的入口。两个引擎尚未共享计算状态，不能称为完全融合。作者已授权整合源码与原始插画；保留原始许可证与署名。原版数据不会被自动覆盖或转换。

## 安装
仅在仓库根目录已出现 manifest.json、index.js、src/、scripts/、assets/ 和 fusion-build.json 后，才可使用 SillyTavern 的 Git URL 安装：
https://github.com/taoqiqi111/BioFusion

首次安装前，备份聊天及全局设置，禁用两个旧扩展并刷新。统一入口默认关闭，选择引擎并保存后刷新。原版功能通过打开当前原生面板使用。切换前须结束正文生成、等待原版推演和存档完成。不要同时启用旧扩展。
概览只读：同名角色仅在同一行显示来源，不认定为同一个人；不跨档合并生理数值。TauriTavern/Luker 的 sidecar 尚未加载时显示不可用，不从其他聊天猜测。
禁用后需刷新，尤其 BS BioTracker 原版没有完整卸载接口。

## 源码组装
在有网络的环境运行 `python3 assemble.py --out /tmp/BioFusion`。固定原版提交，包括原版插画、脚本、样式、文档、许可证。工作流如获得权限，会把生成物提交到 main。此处不将组装成功等同于酒馆运行通过。

## 测试
`node --test tests/core.test.mjs`。构建还执行所有生成 JS/MJS 文件的语法检查。真实酒馆多轮推演、迁移、API、主题和手机兼容性尚未验证。

## 原项目
- https://github.com/soduiz/SillyTavern-Bodycord
- https://github.com/Liuuuu54/st_bs_biotracker
