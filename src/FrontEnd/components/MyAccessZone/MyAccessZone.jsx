import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next"
import { apiFetch } from "../../utils/apiClient";
import { formatDateTime } from "../../utils/formatDate";
import PrimaryUnitChangeNote from "../PrimaryUnitChangeNote/PrimaryUnitChangeNote";
import './MyAccessZone.css'

//read-only: the logged-in broker's plan, primary regional unit and the properties it lets them see, plus their
//unlocked regions on Standard. Admins set the primary unit and grant regions, so nothing here is editable
function MyAccessZone() {
    const { t } = useTranslation();
    const [zone,setZone]=useState(null);
    const [error,setError]=useState(false);

    useEffect(()=>{
        apiFetch('/api/user/my-access-zone')
        .then(res=>{
            if(res.success) setZone(res);
            else setError(true);
        })
        .catch(e=>{
            setError(true);
            console.log(e);
        })
    },[]);

    if(error) return <div className="my-access-zone"><p className="my-access-zone-error">{t('myPlan.loadError')}</p></div>;
    if(!zone) return <div className="my-access-zone"><p className="my-access-zone-muted">{t('common.loading')}</p></div>;

    return (
        <div className="my-access-zone">
            <h2>{t('myPlan.title')}</h2>
            <dl className="my-access-zone-fields">
                <div>
                    <dt>{t('myPlan.plan')}</dt>
                    <dd>{t(`roles.${zone.role}`, {defaultValue: String(zone.role)})}</dd>
                </div>
                <div>
                    <dt>{t('myPlan.primaryUnit')}</dt>
                    <dd>{zone.primaryUnit
                        ? `Π.Ε. ${zone.primaryUnit.name} (Περιφέρεια ${zone.primaryRegion.name})`
                        : t('myPlan.notSet')}</dd>
                </div>
            </dl>

            <p className="my-access-zone-scope">
                {t(`myPlan.scope.${zone.scope}`, {unit: zone.primaryUnit?.name, region: zone.primaryRegion?.name})}
            </p>

            {zone.scope==='region' &&
                <section>
                    <h3>{t('myPlan.unlockedRegions')}</h3>
                    {zone.addOnRegions.length===0
                        ? <p className="my-access-zone-muted">{t('myPlan.noUnlockedRegions')}</p>
                        : <ul className="my-access-zone-regions">
                            {zone.addOnRegions.map(region=>(
                                <li key={region.id}>
                                    Περιφέρεια {region.name}
                                    <span className="my-access-zone-muted">
                                        {' · '}{region.expires_at
                                            ? t('myPlan.expires', {date: formatDateTime(region.expires_at)})
                                            : t('myPlan.noExpiry')}
                                    </span>
                                </li>
                            ))}
                        </ul>}
                </section>}

            <PrimaryUnitChangeNote/>
        </div>
    )
}

export default MyAccessZone
