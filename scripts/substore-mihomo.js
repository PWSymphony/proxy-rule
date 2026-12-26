/**
 * Sub-Store 文件「脚本操作」：将指定订阅 / 组合订阅的节点动态注入 Mihomo YAML 模板
 *
 * 使用方法（在 Sub-Store「文件」→ 类型选「通用文件」）：
 *   1. 文件来源选「远程」，填入：
 *      https://raw.githubusercontent.com/PWSymphony/proxy-rule/main/templates/mihomo.yaml
 *   2. 文件操作添加「脚本操作」，类型选「链接」，填入：
 *      https://raw.githubusercontent.com/PWSymphony/proxy-rule/main/scripts/substore-mihomo.js
 *      （默认拉取名为 my-vps 的订阅；如需指定名称或类型，可在链接末尾追加 #name=my-vps&type=subscription 或 #name=my-vps&type=collection）
 */
async function operator(input, targetPlatform, context) {
  const args = typeof $arguments !== 'undefined' ? $arguments : {};
  const subName = args.name || 'my-vps';
  const preferredType = args.type;

  const typesToTry = preferredType ? [preferredType] : ['subscription', 'collection'];
  let nodes = [];
  let lastErr;

  for (const type of typesToTry) {
    try {
      const result = await produceArtifact({
        type,
        name: subName,
        platform: 'ClashMeta',
        produceType: 'internal',
      });
      if (Array.isArray(result) && result.length > 0) {
        nodes = result;
        break;
      }
    } catch (err) {
      lastErr = err;
    }
  }

  if (!nodes.length) {
    throw new Error(
      `[substore-mihomo] 未能从 Sub-Store 获取 "${subName}" 的节点` +
        (lastErr ? `: ${lastErr.message || lastErr}` : '')
    );
  }

  const raw = (input && (input.$content || (input.$files && input.$files[0]))) || '';
  const config = ProxyUtils.yaml.safeLoad(raw) || {};
  config.proxies = nodes;

  // 防御性检查：避免策略组与节点完全重名（防止 Clash Verge Rev v2.6.0 resolveChain 死循环）
  const nodeNames = new Set(nodes.map((n) => n && n.name).filter(Boolean));
  if (Array.isArray(config['proxy-groups'])) {
    for (const group of config['proxy-groups']) {
      if (group && nodeNames.has(group.name)) {
        group.name = `${group.name}-Group`;
      }
    }
  }

  const yamlText = ProxyUtils.yaml.safeDump(config);
  if (input && typeof input === 'object' && !Array.isArray(input)) {
    input.$content = yamlText;
    return input;
  }
  return yamlText;
}
