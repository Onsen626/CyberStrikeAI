// The hosted PR suite covers desktop UI in Chinese and English. Local runs keep all cases.
export const desktopCi = process.env.FRONTEND_CI_SCOPE === 'desktop-zh-en';
export const includeLocale = locale => !desktopCi || ['zh-CN', 'en-US'].includes(locale);
