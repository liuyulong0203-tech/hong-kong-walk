# 漫游香港 · Hong Kong Walk

在浏览器中步行、驾驶，探索香港中环与维多利亚港。使用 Three.js 渲染地形、建筑、街道和交通，React 提供地图、角色选择及交互界面。

**[在线试玩](https://wander-hk.github.io/hong-kong-walk/)** · [数据与素材署名](THIRD_PARTY.md)

## 源码版本

对应线上试玩第 134 版，源提交为 `f8eda93ae42f50674a0432f9e3c8b7439ec6bd00`。开源版使用独立的 Vite 浏览器入口，开发和构建使用公共 npm 依赖。项目中包括街区数据、程序化建筑、天气、步行与驾驶逻辑和原创音乐合成代码。开场播放 53 秒的维港雨夜影片。默认从花园道街口开始漫游，初始手枪位于 The Henderson 的有盖行人连廊。

## 本地开发

使用 Node.js 24 和 pnpm 11。在仓库根目录运行

```sh
pnpm install --frozen-lockfile
pnpm test
pnpm build
```

运行 `node export-model.mjs` 可直接从参数生成国际金融中心二期。该脚本会重新读取生成的 GLB，验证楼高和参数更新，输出至 `public/downloads/two-ifc-parametric.glb`。这一步只使用随库代码。

运行 `pnpm dev` 即可打开可旋转、缩放的 IFC 二期三维示例，它直接使用本项目的建筑生成器。

完整漫游还会加载角色、载具及部分贴图。需要自行持有相应授权的兼容文件，按 [文件清单](scripts/local-assets.json) 放到对应的 `public/` 子目录。运行 `pnpm assets` 可逐项核对是否齐全，再重新启动 `pnpm dev` 打开终端给出的本地地址。静态部署请在备齐素材后再构建。无论本地是否备齐素材，都可通过 `?view=landmark` 查看单体模型；完整线上体验见上方试玩链接。

## 从哪里读起

- [app/world.ts](app/world.ts) 负责场景和相机。
- [app/ifc-model.ts](app/ifc-model.ts) 与 [app/boc-model.ts](app/boc-model.ts) 分别构建国际金融中心二期和中银大厦。
- [app/page.tsx](app/page.tsx) 连接开场菜单、地图、设置与手动漫游。
- [DATA.md](DATA.md) 记录数据集、处理方式和建模精度。

## 许可

项目自有程序代码采用 [MIT](LICENSE)。第三方模型、字体和空间数据库按[各自的条款](THIRD_PARTY.md)分发。
