/** Only one thing is checked: that every colour comes from brand/tokens.json, through its role. */
const config = {
  rules: {
    'color-no-hex': true,
    'color-named': 'never',
    'function-disallowed-list': [/^(rgb|hsl|hwb|lab|lch|oklab|oklch|color)a?$/i],
  },
};

export default config;
