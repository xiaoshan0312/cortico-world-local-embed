// 框架按 package.json 的 `main` 导入本文件，并读取具名导出 id/label/defaults/create
// 作为 WorldDefinition（不是默认导出）。
import { LOCAL_EMBED_WORLD } from './definition.ts';

export const id = LOCAL_EMBED_WORLD.id;
export const label = LOCAL_EMBED_WORLD.label;
export const defaults = LOCAL_EMBED_WORLD.defaults;
export const create = LOCAL_EMBED_WORLD.create;

export { LOCAL_EMBED_WORLD } from './definition.ts';
export default LOCAL_EMBED_WORLD;
export { LOCAL_EMBED_DEFAULTS, LOCAL_EMBED_CONFIG_GROUP, type LocalEmbedConfig } from './config.ts';
