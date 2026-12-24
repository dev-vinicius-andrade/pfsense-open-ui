/** Small XML reader for config.xml: a node is { tag, text, children }. */

const ENTITIES = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" };
const decode = (text) =>
  text.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (whole, name) => {
    if (name[0] !== '#') return ENTITIES[name] ?? whole;
    return String.fromCodePoint(name[1].toLowerCase() === 'x' ? parseInt(name.slice(2), 16) : Number(name.slice(1)));
  });

export function parseXml(source) {
  const root = { tag: '', text: '', children: [] };
  const stack = [root];
  const token = /<!\[CDATA\[([\s\S]*?)\]\]>|<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!DOCTYPE[^>]*>|<\/([^\s>]+)\s*>|<([^\s/>]+)([^>]*?)(\/?)>|([^<]+)/g;
  for (const [, cdata, closing, opening, , selfClosing, text] of source.matchAll(token)) {
    const top = stack.at(-1);
    if (cdata !== undefined) top.text += cdata;
    else if (text !== undefined) top.text += decode(text);
    else if (closing) {
      if (stack.length < 2 || top.tag !== closing) throw new Error(`config.xml is damaged near </${closing}>`);
      if (top.children.length > 0) top.text = '';
      stack.pop();
    } else if (opening) {
      const node = { tag: opening, text: '', children: [] };
      top.children.push(node);
      if (!selfClosing) stack.push(node);
    }
  }
  if (stack.length !== 1) throw new Error('config.xml is incomplete');
  return root.children[0];
}

/** Nodes at a path such as `nat/outbound/rule`; `*` matches any tag. */
export function findAll(node, xmlPath) {
  let nodes = [node];
  for (const tag of xmlPath.split('/')) {
    nodes = nodes.flatMap((n) => n.children.filter((c) => tag === '*' || c.tag === tag));
  }
  return nodes;
}

/** Text of the first node at the path, or undefined when the tag is absent. */
export function textAt(node, xmlPath) {
  return findAll(node, xmlPath)[0]?.text;
}

/** Leaf texts of a tree, without the parts whose tag is in `skip`. */
export function* leaves(node, skip = new Set()) {
  if (skip.has(node.tag)) return;
  if (node.children.length === 0) yield node.text;
  for (const child of node.children) yield* leaves(child, skip);
}
