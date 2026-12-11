import './SubscriptionPlanCard.css'
import { useTranslation, Trans } from 'react-i18next'
import { Link } from 'react-router'
import { CONTACT_EMAIL } from '../../utils/contact'

//the card's four in-flow children (heading, price, action, benefits) line up across cards through CSS
//subgrid (see the .css), so keep the current-plan badge inside the heading and includes + benefits
//together in one block. The action sits right under the price so a long benefit list never pushes it down.
//The ribbon is absolutely positioned and takes no grid cell
function SubscriptionPlanCard({plan, current, manageUrl}) {
    const { t } = useTranslation();
    const titleId=`plan-${plan.id}-title`;
    const noteId=`plan-${plan.id}-note`;

    let action;
    if(current && manageUrl){
        action=<Link className="plan-button plan-button-secondary" to={manageUrl}>{t('plans.managePlan')}</Link>;
    }
    else if(plan.price===null){
        action=<a className="plan-button" href={`mailto:${CONTACT_EMAIL}`}>{t('plans.contactSales')}</a>;
    }
    else{
        //no checkout exists yet: aria-disabled (not disabled) keeps it focusable, so keyboard and
        //screen-reader users still reach it and hear why it does nothing
        action=<>
            <button type="button" className="plan-button" aria-disabled="true" aria-describedby={noteId}>{t('plans.iWantIt')}</button>
            <p id={noteId} className="plan-note">{t('plans.comingSoon')}</p>
        </>;
    }

  return (
    <article className={'plan-card'+(plan.featured?' plan-card-featured':'')+(current?' plan-card-current':'')} aria-labelledby={titleId}>
        {plan.featured && <p className="plan-ribbon">{t('plans.bestValue')}</p>}

        <div className="plan-heading">
            {current && <p className="plan-current-badge">{t('plans.currentPlan')}</p>}
            <h2 id={titleId} className="plan-title">{plan.id}</h2>
            <p className="plan-target-group">{t(`plans.targetGroups.${plan.targetGroup}`)}</p>
        </div>
        <p className="plan-price">
            {plan.price===null
                ? <span className="plan-price-custom">{t('plans.customPricing')}</span>
                : <>
                    <span className="plan-price-amount">
                        {/* the € is its own small span so the number carries the weight; its side comes from the locale */}
                        <Trans i18nKey="plans.price" values={{amount:plan.price}} components={{cur:<span className="plan-price-currency"/>}}/>
                    </span>
                    <span className="plan-price-period">{t('plans.perMonth')}</span>
                </>}
        </p>
        <div className="plan-action">{action}</div>
        <div className="plan-benefits-block">
            {plan.includes && <p className="plan-includes">{t('plans.includesPrevious',{plan:plan.includes})}</p>}
            <ul className="plan-benefits">
                {plan.benefits.map(benefit=>
                    <li key={benefit} className="benefit">
                        <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="18" height="18" fill="currentColor" viewBox="0 0 16 16"><path d="M13.854 3.646a.5.5 0 0 1 0 .708l-7 7a.5.5 0 0 1-.708 0l-3.5-3.5a.5.5 0 1 1 .708-.708L6.5 10.293l6.646-6.647a.5.5 0 0 1 .708 0"/></svg>
                        <span>{t(`plans.benefits.${benefit}`)}</span>
                    </li>)}
            </ul>
        </div>
    </article>
  )
}

export default SubscriptionPlanCard
