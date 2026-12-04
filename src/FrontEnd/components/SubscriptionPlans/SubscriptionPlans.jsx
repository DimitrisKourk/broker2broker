import { useAuth } from "../AuthContext/AuthContext"
import { useTranslation } from "react-i18next"
import SubscriptionPlanCard from "../SubscriptionPlanCard/SubscriptionPlanCard";
import './SubscriptionPlans.css'

//plan ids stay English: they're the card's CSS class, the /buy-plan/<id> route and the #<id>-details anchor
const PLANS=[
    {id:'Basic', price:10, targetGroup:'basic', benefits:['oneRegionalUnit','favourites','unlimitedAssociates']},
    {id:'Standard', price:20, targetGroup:'standard', benefits:['oneRegion','multipleRegions','favourites','unlimitedAssociates']},
    //property boosts are parked until the feature exists; don't advertise them here before then
    {id:'Unlimited', price:35, targetGroup:'unlimited', benefits:['everythingStandard','allProperties']},
    {id:'Enterprise', price:null, targetGroup:'enterprise', benefits:['everythingUnlimited','adminAccount','employeeAccounts']},
];

function SubscriptionPlans() {
    const auth=useAuth();
    const { t } = useTranslation();

  return (
    <div className="subscriptions-pricing">
        <div className="subscription-plans-wrapper">
        {PLANS.map(plan=>
            <SubscriptionPlanCard key={plan.id} title={plan.id} price={plan.price ?? t('plans.contactUs')}
                targetGroup={t(`plans.targetGroups.${plan.targetGroup}`)}
                benefits={plan.benefits.map(benefit=>t(`plans.benefits.${benefit}`))}/>)}
        </div>
        <div className='plan-details'>
            {PLANS.map(plan=><div key={plan.id} id={`${plan.id}-details`}>{t('plans.details',{plan:plan.id})}</div>)}
        </div> 
    </div>  
  )
}

export default SubscriptionPlans