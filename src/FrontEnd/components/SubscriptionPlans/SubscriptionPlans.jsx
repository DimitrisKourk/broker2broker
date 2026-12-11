import { useAuth } from "../AuthContext/AuthContext"
import { useTranslation } from "react-i18next"
import SubscriptionPlanCard from "../SubscriptionPlanCard/SubscriptionPlanCard";
import './SubscriptionPlans.css'

//plan ids stay English: they're the plan names shown on the cards and in the comparison table.
//role is the users.role value for that plan, used to mark the logged-in broker's current plan.
//includes: the card lists only what this plan adds on top of the named one
const PLANS=[
    {id:'Basic', role:1, price:10, targetGroup:'basic', benefits:['oneRegionalUnit','favourites','unlimitedAssociates']},
    {id:'Standard', role:2, price:20, featured:true, targetGroup:'standard', benefits:['oneRegion','multipleRegions','favourites','unlimitedAssociates']},
    //property boosts are parked until the feature exists; don't advertise them here before then
    {id:'Unlimited', role:3, price:35, targetGroup:'unlimited', includes:'Standard', benefits:['allProperties']},
    {id:'Enterprise', role:4, price:null, targetGroup:'enterprise', includes:'Unlimited', benefits:['adminAccount','employeeAccounts']},
];

//one value per plan, in PLANS order. Mirrors the access-zone rules in user.service.js getAccessZone
const COMPARISON=[
    ['homeUnit',     ['yes','yes','yes','yes']],
    ['homeRegion',   ['no','yes','yes','yes']],
    ['extraRegions', ['no','addOn','yes','yes']],
    ['allGreece',    ['no','no','yes','yes']],
    ['favourites',   ['yes','yes','yes','yes']],
    ['associates',   ['yes','yes','yes','yes']],
    ['teamAccounts', ['no','no','no','yes']],
];
const NOTES=['homeSet','associates','extraRegions','ownListings'];

function CompareValue({value}) {
    const { t } = useTranslation();
    if(value==='yes') return (
        <span className="compare-yes">
            <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="18" height="18" fill="currentColor" viewBox="0 0 16 16"><path d="M13.854 3.646a.5.5 0 0 1 0 .708l-7 7a.5.5 0 0 1-.708 0l-3.5-3.5a.5.5 0 1 1 .708-.708L6.5 10.293l6.646-6.647a.5.5 0 0 1 .708 0"/></svg>
            <span className="visually-hidden">{t('plans.details.included')}</span>
        </span>
    );
    if(value==='addOn') return <span className="compare-addon">{t('plans.details.addOn')}</span>;
    return (
        <span className="compare-no">
            <span aria-hidden="true">—</span>
            <span className="visually-hidden">{t('plans.details.notIncluded')}</span>
        </span>
    );
}

//children render between the cards and the compare link (the pricing page puts its explainer there)
function SubscriptionPlans({children}) {
    const auth=useAuth();
    const { t } = useTranslation();
    //only a logged-in broker has a current plan; roles outside 1-4 (no plan, admins) match none
    const currentRole = auth.isAuthenticated==="true" ? auth.user?.role : null;
    const manageUrl = auth.user?.username ? `/my-profile/${auth.user.username}/subscription` : null;

  return (
    <div className="subscriptions-pricing">
        <div className="subscription-plans-wrapper">
            {PLANS.map(plan=>
                <SubscriptionPlanCard key={plan.id} plan={plan} current={currentRole===plan.role} manageUrl={manageUrl}/>)}
        </div>

        {children}

        <a className="plans-compare-link" href="#plan-details">{t('plans.compare')}</a>

        <section id="plan-details" className="plan-details" aria-labelledby="plan-details-title">
            <h2 id="plan-details-title">{t('plans.details.title')}</h2>
            <p className="plan-details-intro">{t('plans.details.intro')}</p>

            <div className="plan-compare-scroll">
                <table className="plan-compare">
                    <thead>
                        <tr>
                            <th scope="col">{t('plans.details.feature')}</th>
                            {PLANS.map(plan=><th scope="col" key={plan.id}>{plan.id}</th>)}
                        </tr>
                    </thead>
                    <tbody>
                        {COMPARISON.map(([row,values])=>
                            <tr key={row}>
                                <th scope="row">{t(`plans.details.rows.${row}`)}</th>
                                {values.map((value,i)=><td key={PLANS[i].id}><CompareValue value={value}/></td>)}
                            </tr>)}
                    </tbody>
                </table>
            </div>

            <h3>{t('plans.details.notesTitle')}</h3>
            <ul className="plan-details-notes">
                {NOTES.map(note=><li key={note}>{t(`plans.details.notes.${note}`)}</li>)}
            </ul>
        </section>
    </div>
  )
}

export default SubscriptionPlans
