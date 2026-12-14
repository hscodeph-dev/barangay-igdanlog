// Applies the saved primary colour to the public header and footer.
// Only a six-digit hex value is accepted; anything else falls back to the built-in colour.
const HEX = /^#[0-9A-Fa-f]{6}$/;
const FALLBACK = '#005c40';

export function PublicColours({ primary }: { primary: string }) {
  const colour = HEX.test(primary) ? primary : FALLBACK;
  const css = `.ig-header,.ig-top,.ig-main-header,.ig-footer{background:${colour}!important}` +
    `.ig-seal{border-color:${colour}!important}`;
  return <style dangerouslySetInnerHTML={{ __html: css }} />;
}
