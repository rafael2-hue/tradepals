const config = {
  plugins: {
    "@tailwindcss/postcss": {},
    // Older Safari (iPads that can't update past iOS 15.3) ignores everything inside
    // @layer, which left the site unstyled there. This flattens the layers into plain
    // CSS with the same cascade order. Production only: Tailwind's dev output is still
    // nested CSS, which this plugin mangles (it dropped the breakpoint rules).
    ...(process.env.NODE_ENV === "production" ? { "@csstools/postcss-cascade-layers": {} } : {}),
  },
};

export default config;
