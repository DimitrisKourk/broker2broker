import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import './NotFound.css'

//catch-all for any URL no route matches, so a bad link never leaves a blank page
function NotFound() {
    const { t } = useTranslation();
    return (
        <main className="main not-found-page">
            <h1>{t('notFoundPage.title')}</h1>
            <p>{t('notFoundPage.text')}</p>
            <Link to="/" className="not-found-home">{t('notFoundPage.home')}</Link>
        </main>
    )
}

export default NotFound
