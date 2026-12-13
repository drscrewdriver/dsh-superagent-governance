/**
 * host-modules.d.ts — 宿主可选成员的环境声明。
 *
 * 这两个包只在**装进宿主 profile 后**才解析得到（宿主自带），从 npm 单独
 * `npm ci` 出来的 CI 检出里既不在 dependencies 也不在 devDependencies ——
 * 类型检查于是报 TS2307「找不到模块」，把整条发版门禁拦在类型阶段。
 *
 * 它们在本插件里都是**可降级**引用（见 compat/settings-waist.ts 与
 * index.ts 的 loadIncludeNamespace），缺失时走回退分支而不是崩，
 * 所以这里按「形状未知但存在」声明，不做结构性约束：
 * 真正的判据在运行时探针里，不在编译期。
 */
declare module '@deepseek-ai/dsh-settings' {
  /** 宿主设置命名空间助手；老宿主可能没有。 */
  export const settingsNamespace: ((value: string) => string) | undefined;
  const namespace: unknown;
  export default namespace;
}

declare module '@deepseek-ai/cordis-plugin-include' {
  const include: unknown;
  export default include;
}
