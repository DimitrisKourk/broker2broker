import { useTranslation } from 'react-i18next'
import SubscriptionPlans from '../../components/SubscriptionPlans/SubscriptionPlans'
import './Pricing.css'

function Pricing() {
    const { t } = useTranslation();
    return (
        <main className='main pricing-page dither-band'>
            <header className='pricing-header'>
                <p className='pricing-eyebrow'>{t('plans.pageTitle')}</p>
                <h1>{t('plans.headline')}</h1>
            </header>
            <SubscriptionPlans>
                <p className='pricing-subtitle'>{t('plans.pageSubtitle')}</p>
            </SubscriptionPlans>
        </main>
    )
}

export default Pricing
