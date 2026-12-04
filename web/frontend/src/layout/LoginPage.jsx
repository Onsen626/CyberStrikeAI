import { useState } from 'react';
import { Form, withField } from '@douyinfe/semi-ui';
import { IconLock, IconUser } from '../components/icons';
import { useAuth } from '../lib/auth';
import { useT } from '../lib/i18n';
import { errorMessage } from '../lib/http';

import { Button } from '../components/fluid/Button';
import { Input } from '../components/fluid/forms/TextFields';
import { Banner, BannerTitle } from '../components/fluid/vendor/banner';
import { Card } from '../components/fluid/vendor/card';
import { fontWeights } from '../components/fluid/vendor/font-weight';
import loginArtwork from '../assets/penny-login-artwork.png';
import './login-page.css';

// Keep the icon inside the focus outline and let the existing Form manage validation.
const LoginInput = withField(function LoginInput({ prefix, value, onChange, validateStatus, ...props }) {
    return (
        <span className="semi-input-wrapper cs-login-input">
            <span aria-hidden="true">{prefix}</span>
            <Input {...props} value={value ?? ''} onChange={event => onChange(event.currentTarget.value, event)} />
        </span>
    );
});

export default function LoginPage() {
    const { login } = useAuth();
    const t = useT();
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    async function submit(values) {
        setLoading(true);
        setError('');
        try {
            await login(values.username, values.password);
        } catch (err) {
            setError(errorMessage(err, t('login.loginFailed', null, '登录失败')));
        } finally {
            setLoading(false);
        }
    }

    return (
        <main className="cs-login-page">
            <section className="cs-login-story">
                <picture className="cs-login-artwork-frame">
                    <source media="(min-width: 641px)" srcSet={loginArtwork} />
                    <img className="cs-login-artwork" src="/static/logo.png" alt="Penny" width={1189} height={1323} />
                </picture>
                <div className="cs-login-brand">
                    <img src="/static/logo.png" alt="" className="cs-login-logo" />
                    <span className="cs-brand-name">Penny</span>
                </div>
            </section>
            <section className="cs-login-form-panel">
                <div className="cs-fluid-scope">
                    <Card className="cs-login-card">
                        <h1 style={{ fontVariationSettings: fontWeights.semibold }} className="cs-login-form-heading">{t('login.welcome', null, '欢迎回来')}</h1>
                        <span className="cs-login-support">{t('login.welcomeHint', null, '登录你的安全工作台，继续探索。')}</span>
                        <Form onSubmit={submit} className="cs-login-form">
                            {error && <Banner status="error" contrast="high" className="cs-error-banner"><BannerTitle>{error}</BannerTitle></Banner>}
                            <LoginInput
                                field="username"
                                label={t('login.username', null, '用户名')}
                                prefix={<IconUser />}
                                placeholder={t('login.usernamePlaceholder', null, '请输入用户名')}
                                autoComplete="username"
                                rules={[{ required: true, message: t('login.usernameRequired', null, '请输入用户名') }]}
                            />
                            <LoginInput
                                field="password"
                                label={t('login.password', null, '密码')}
                                prefix={<IconLock />}
                                type="password"
                                autoComplete="current-password"
                                placeholder={t('login.passwordPlaceholder', null, '请输入密码')}
                                rules={[{ required: true, message: t('login.passwordRequired', null, '请输入密码') }]}
                            />
                            <Button type="submit" className="cs-login-submit" loading={loading}>
                                {t('login.submit', null, '登录')}
                            </Button>
                        </Form>
                        <span className="cs-login-support cs-login-note">{t('login.authorizedOnly', null, '仅在明确授权的范围内开展安全测试')}</span>
                    </Card>
                </div>
            </section>
        </main>
    );
}
