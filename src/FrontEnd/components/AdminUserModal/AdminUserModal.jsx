import { useState, useEffect, useCallback } from "react";
import { useTranslation } from "react-i18next"
import Modal from "../Modal/Modal";
import CloseWindowX from "../CloseWindowX/CloseWindow";
import RegionalUnitSelect from "../RegionalUnitSelect/RegionalUnitSelect";
import { apiFetch } from "../../utils/apiClient";
import { formatDateTime } from "../../utils/formatDate";
import { roleGroup } from "../../utils/roles";
import '../RegistrationRequestDetailsModal/RegistrationRequestDetailsModal.css'
import '../AdminUsers/AdminUsers.css'
import './AdminUserModal.css'

const STANDARD_ROLE=2; //only Standard's zone reads add-on regions, so the server refuses grants for other roles

//the picked day as the end of that day in Greek winter time, so a grant never lapses before the chosen day is over
//(in summer it runs to 00:59 the next morning)
const endOfDay= (date)=> `${date}T23:59:59+02:00`;
//today as yyyy-mm-dd in local time, the earliest expiry the date input offers
const today= ()=> {
    const now=new Date();
    return `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;
};

//one user's primary regional unit (editable) and add-on regions (listed, granted, revoked), for the admin users page.
//onChanged reloads the users list after a change
function AdminUserModal({user, onClose, onChanged}) {
    const { t } = useTranslation();
    const [homeUnitId,setHomeUnitId]=useState(user.home_location_id ?? "");
    const [confirmingUnitChange,setConfirmingUnitChange]=useState(false);
    const [access,setAccess]=useState(null); //{homeRegionId, regions} from the server
    const [regions,setRegions]=useState([]);
    const [grantRegionId,setGrantRegionId]=useState("");
    const [grantExpiry,setGrantExpiry]=useState("");
    const [submitting,setSubmitting]=useState(false);
    const [error,setError]=useState(null);
    const [notice,setNotice]=useState(null);

    //pending and declined users get their unit at approval, so the server refuses a change until then
    const canEditUnit= user.request_status!==0 && user.request_status!==2;
    const currentUnitId= user.home_location_id ?? "";
    const unitChanged= homeUnitId!==currentUnitId;
    const isStandard= user.role===STANDARD_ROLE;

    const loadAccess= useCallback(()=>{
        return apiFetch(`/api/user/admin/region-access/${user.user_id}`)
        .then(res=>{
            if(res.success) setAccess({homeRegionId:res.homeRegionId, regions:res.regions});
            else setError(res.message ?? t('common.somethingWrong'));
        })
        .catch(e=>setError(t('admin.requestError', {error: String(e)})));
    },[user.user_id,t]);

    useEffect(()=>{
        loadAccess();
        apiFetch('/api/location/regions')
        .then(res=>{ if(res.success) setRegions(res.regions); })
        .catch(e=>console.log(e));
    },[loadAccess]);

    //runs a change, then reloads this user's grants and the users list
    const submit= (path,options,successNotice)=>{
        setSubmitting(true);
        setError(null);
        setNotice(null);
        return apiFetch(path,options)
        .then(res=>{
            if(!res.success){
                setError(Object.values(res.errors ?? {})[0] ?? res.message ?? t('common.somethingWrong'));
                return false;
            }
            setNotice(successNotice(res));
            return Promise.all([loadAccess(),onChanged()]).then(()=>true);
        })
        .catch(e=>{
            setError(t('admin.requestError', {error: String(e)}));
            return false;
        })
        .finally(()=>setSubmitting(false));
    }

    const handleUnitChange= ()=>{
        setConfirmingUnitChange(false);
        submit(`/api/user/admin/home-location/${user.user_id}`,
            {method:"PUT", json:{home_location_id: homeUnitId}},
            ()=>t('admin.users.unitSaved'));
    }

    const handleGrant= ()=>{
        submit(`/api/user/admin/region-access/${user.user_id}`,
            {method:"POST", json:{region_id: grantRegionId, expires_at: grantExpiry ? endOfDay(grantExpiry) : null}},
            res=>t(res.created ? 'admin.users.regionGranted' : 'admin.users.regionUpdated'))
        .then(ok=>{
            if(ok){
                setGrantRegionId("");
                setGrantExpiry("");
            }
        });
    }

    const handleRevoke= (regionId)=>{
        submit(`/api/user/admin/region-access/${user.user_id}/${regionId}`,
            {method:"DELETE"},
            ()=>t('admin.users.regionRevoked'));
    }

    //the primary region is already in the zone, so it isn't offered
    const grantableRegions= regions.filter(region=>region.location_id!==access?.homeRegionId);

    return (
        <Modal isOpen={true} modalStyle="registration-request-modal">
            <CloseWindowX onClose={onClose}/>
            <div className="registration-request-content">
                <h2>{user.name} {user.surname}</h2>
                <span className={`admin-users-status role-${roleGroup(user.role)}`}>
                    {t(`admin.users.roles.${user.role}`, {defaultValue: user.role_name ?? String(user.role)})}
                </span>

                <dl className="registration-request-fields">
                    <div><dt>{t('common.username')}</dt><dd>{user.username}</dd></div>
                    <div><dt>{t('admin.business')}</dt><dd>{user.business_name || '—'}</dd></div>
                    <div><dt>{t('register.fields.email')}</dt><dd>{user.email || '—'}</dd></div>
                    <div>
                        <dt>{t('admin.users.homeRegion')}</dt>
                        <dd>{user.home_region_name ? `Περιφέρεια ${user.home_region_name}` : '—'}</dd>
                    </div>
                </dl>

                <section className="admin-user-section">
                    <h3>{t('admin.homeUnit')}</h3>
                    {canEditUnit ? <>
                        <RegionalUnitSelect id="admin-user-home-unit" label={t('admin.users.unitLabel')}
                            value={homeUnitId} onChange={setHomeUnitId} disabled={submitting}
                            proposedUnitId={user.proposed_unit_id}/>
                        <div className="registration-request-actions">
                            <button className="approve" disabled={submitting || !homeUnitId || !unitChanged}
                                    onClick={()=>setConfirmingUnitChange(true)}>{t('admin.saveHomeUnit')}</button>
                        </div>
                    </> : <p className="admin-user-note">
                        {user.home_unit_name ? `Π.Ε. ${user.home_unit_name}. ` : ''}{t('admin.users.unitAtApproval')}
                    </p>}
                </section>

                <section className="admin-user-section">
                    <h3>{t('admin.users.addOnRegions')}</h3>
                    {access===null ? <p className="admin-user-note">{t('common.loading')}</p>
                    : access.regions.length===0 ? <p className="admin-user-note">{t('admin.users.noRegions')}</p>
                    : (
                        <ul className="admin-user-regions">
                            {access.regions.map(region=>(
                                <li key={region.region_id} className={region.expired ? 'expired' : ''}>
                                    <div>
                                        <strong>Περιφέρεια {region.region_name}</strong>
                                        {region.expired && <span className="admin-user-expired">{t('admin.users.expired')}</span>}
                                        <span className="admin-user-note">
                                            {region.expires_at
                                                ? t('admin.users.expiresAt', {date: formatDateTime(region.expires_at)})
                                                : t('admin.users.noExpiry')}
                                            {' · '}
                                            {t('admin.users.grantedBy', {admin: region.granted_by_username ?? '—', date: formatDateTime(region.granted_at)})}
                                        </span>
                                    </div>
                                    <div className="registration-request-actions">
                                        <button className="decline" disabled={submitting}
                                                onClick={()=>handleRevoke(region.region_id)}>{t('admin.users.revoke')}</button>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    )}

                    {isStandard ? (
                        <div className="admin-user-grant">
                            <label htmlFor="admin-user-grant-region">{t('admin.users.grantRegion')}</label>
                            <select id="admin-user-grant-region" value={grantRegionId} disabled={submitting || !grantableRegions.length}
                                    onChange={e=>setGrantRegionId(e.target.value)}>
                                <option value="" disabled>{t('admin.users.selectRegion')}</option>
                                {grantableRegions.map(region=>
                                    <option key={region.location_id} value={region.location_id}>Περιφέρεια {region.short_name}</option>)}
                            </select>
                            <label htmlFor="admin-user-grant-expiry">{t('admin.users.expiryOptional')}</label>
                            <input id="admin-user-grant-expiry" type="date" min={today()} value={grantExpiry}
                                   disabled={submitting} onChange={e=>setGrantExpiry(e.target.value)}/>
                            <span className="regional-unit-select-hint">{t('admin.users.grantHint')}</span>
                            <div className="registration-request-actions">
                                <button className="approve" disabled={submitting || !grantRegionId}
                                        onClick={handleGrant}>{t('admin.users.grant')}</button>
                            </div>
                        </div>
                    ) : <p className="admin-user-note">{t('admin.users.standardOnly')}</p>}
                </section>

                {error && <p className="registration-request-error">{error}</p>}
                {notice && <p className="admin-user-notice">{notice}</p>}
            </div>

            {/* the primary unit decides which properties the broker can see */}
            <Modal isOpen={confirmingUnitChange} modalStyle="registration-request-modal registration-request-confirm">
                <h3>{t('admin.changeHomeUnitTitle')}</h3>
                <p>{t('admin.changeHomeUnitText', {name: `${user.name} ${user.surname}`})}</p>
                <div className="registration-request-actions">
                    <button onClick={()=>setConfirmingUnitChange(false)}>{t('common.cancel')}</button>
                    <button className="approve" onClick={handleUnitChange}>{t('admin.saveHomeUnit')}</button>
                </div>
            </Modal>
        </Modal>
    )
}

export default AdminUserModal
