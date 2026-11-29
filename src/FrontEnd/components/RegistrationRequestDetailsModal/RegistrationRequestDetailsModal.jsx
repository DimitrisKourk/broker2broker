import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next"
import Modal from "../Modal/Modal";
import CloseWindowX from "../CloseWindowX/CloseWindow";
import { apiFetch } from "../../utils/apiClient";
import { formatDateTime } from "../../utils/formatDate";
import './RegistrationRequestDetailsModal.css'

const DECLINE_REASON_MAX_LENGTH=500; //matches the backend limit / decline_reason column
//every registration field except username/password, which the backend never sends; labels are register.fields.<field>
const REGISTRATION_FIELDS=['name','surname','business_name','afm','area_of_operation','email','phone_mobile','phone_landline'];

function RegistrationRequestDetailsModal({request, onClose, onDecided}) {
    const [declining,setDeclining]=useState(false);
    const [reason,setReason]=useState("");
    const [submitting,setSubmitting]=useState(false);
    const [error,setError]=useState(null);
    const [confirmingReverse,setConfirmingReverse]=useState(false);
    //the verified primary regional unit sent with the approval, preset to the unit of the broker's proposed office
    const [homeUnitId,setHomeUnitId]=useState(request.proposed_unit_id ?? "");
    const [regionalUnits,setRegionalUnits]=useState([]);
    const [unitsError,setUnitsError]=useState(false);
    const { t } = useTranslation();

    const isPending= request.status===0;
    const isDeclined= request.status===2;
    const approverName= request.approver_name ? `${request.approver_name} ${request.approver_surname}` : null;
    const canApprove= isPending || isDeclined;

    //only needed while the request can still be approved
    useEffect(()=>{
        if(!canApprove) return;
        apiFetch('/api/location/regional-units')
        .then(res=>{
            if(res.success) setRegionalUnits(res.regionalUnits);
            else setUnitsError(true);
        })
        .catch(e=>{
            setUnitsError(true);
            console.log(e);
        })
    },[canApprove]);

    //the dropdown's groups, in the server's region order
    const unitsByRegion=regionalUnits.reduce((groups,unit)=>{
        const last=groups[groups.length-1];
        if(last && last.regionId===unit.region_id) last.units.push(unit);
        else groups.push({regionId:unit.region_id, regionName:unit.region_name, units:[unit]});
        return groups;
    },[]);
    const homeUnitName=regionalUnits.find(unit=>unit.location_id===homeUnitId)?.short_name;
    //the server replaces the settlement label with the unit's name when the admin corrects the unit
    const labelWillChange= homeUnitId!=="" && homeUnitId!==request.proposed_unit_id;

    const submitDecision= (path,json)=> {
        setSubmitting(true);
        setError(null);
        apiFetch(path, { method: "PUT", json })
        .then(res=>{
            if (res.success) onDecided();
            else {
                setError(res.errors?.reason ?? res.errors?.home_location_id ?? res.message ?? t('common.somethingWrong'));
                setSubmitting(false);
            }
        })
        .catch(e=>{
            setError(t('admin.requestError', {error: String(e)}));
            setSubmitting(false);
        })
    }

    const handleApprove= ()=> {
        setConfirmingReverse(false);
        submitDecision('/api/user/admin/approve-registration', {request_id: request.request_id, home_location_id: homeUnitId});
    }

    const handleDecline= ()=> {
        submitDecision('/api/user/admin/decline-registration', {request_id: request.request_id, reason: reason.trim()});
    }

    return (
        <Modal isOpen={true} modalStyle="registration-request-modal">
            <CloseWindowX onClose={onClose}/>
            <div className="registration-request-content">
                <h2>{request.name} {request.surname}</h2>
                <span className={`registration-request-status status-${request.status}`}>{t(`admin.status.${request.status}`)}</span>

                <dl className="registration-request-fields">
                    {REGISTRATION_FIELDS.map(field=>(
                        <div key={field}>
                            <dt>{t(`register.fields.${field}`)}</dt>
                            <dd>{request[field] || '—'}</dd>
                        </div>
                    ))}
                    <div>
                        <dt>{t('admin.proposedOffice')}</dt>
                        <dd>{request.proposed_unit_id
                            ? t('admin.proposedOfficeValue', {unit: request.proposed_unit_name})
                            : t('admin.noProposedOffice')}</dd>
                    </div>
                    {!canApprove &&
                        <div>
                            <dt>{t('admin.homeUnit')}</dt>
                            <dd>{request.home_unit_name ? `Π.Ε. ${request.home_unit_name}` : '—'}</dd>
                        </div>}
                    <div>
                        <dt>{t('admin.submitted')}</dt>
                        <dd>{formatDateTime(request.request_date)}</dd>
                    </div>
                    {!isPending && <>
                        <div>
                            <dt>{t(isDeclined ? 'admin.declinedBy' : 'admin.approvedBy')}</dt>
                            <dd>{approverName ?? '—'}</dd>
                        </div>
                        <div>
                            <dt>{t('admin.decisionDate')}</dt>
                            <dd>{formatDateTime(request.decision_date)}</dd>
                        </div>
                    </>}
                </dl>

                {/* kept after a decline is reversed, so it's also shown on approved requests as history */}
                {request.decline_reason &&
                    <div className="registration-request-reason">
                        <h3>{t(isDeclined ? 'admin.declineReason' : 'admin.previouslyDeclined')}</h3>
                        <p>{request.decline_reason}</p>
                    </div>}

                {canApprove && !declining &&
                    <div className="registration-request-home-unit">
                        <label htmlFor="home-unit">{t('admin.homeUnitRequired')}</label>
                        <select id="home-unit" value={homeUnitId} disabled={submitting || !regionalUnits.length}
                                onChange={e=>setHomeUnitId(e.target.value)}>
                            <option value="" disabled>{unitsError ? t('admin.unitsError') : t('admin.selectHomeUnit')}</option>
                            {unitsByRegion.map(region=>(
                                <optgroup key={region.regionId} label={`Περιφέρεια ${region.regionName}`}>
                                    {region.units.map(unit=>
                                        <option key={unit.location_id} value={unit.location_id}>Π.Ε. {unit.short_name}</option>)}
                                </optgroup>
                            ))}
                        </select>
                        <span className="registration-request-hint">{t('admin.homeUnitHint')}</span>
                        {labelWillChange && homeUnitName &&
                            <span className="registration-request-hint">{t('admin.labelWillChange', {unit: homeUnitName})}</span>}
                    </div>}

                {declining &&
                    <div className="registration-request-decline-form">
                        <label htmlFor="decline-reason">{t('admin.reasonRequired')}</label>
                        <textarea id="decline-reason" rows={4} maxLength={DECLINE_REASON_MAX_LENGTH}
                            value={reason} onChange={e=>setReason(e.target.value)} autoFocus/>
                        <span className="registration-request-counter">{reason.length}/{DECLINE_REASON_MAX_LENGTH}</span>
                    </div>}

                {error && <p className="registration-request-error">{error}</p>}
            </div>

            {(isPending || isDeclined) &&
                <div className="registration-request-actions">
                    {isPending && !declining && <>
                        <button className="decline" disabled={submitting} onClick={()=>setDeclining(true)}>{t('admin.decline')}</button>
                        <button className="approve" disabled={submitting || !homeUnitId} onClick={handleApprove}>{t('admin.approve')}</button>
                    </>}
                    {isPending && declining && <>
                        <button disabled={submitting} onClick={()=>{setDeclining(false); setError(null);}}>{t('common.cancel')}</button>
                        <button className="decline" disabled={submitting || !reason.trim()} onClick={handleDecline}>{t('admin.confirmDecline')}</button>
                    </>}
                    {isDeclined &&
                        <button className="approve" disabled={submitting || !homeUnitId} onClick={()=>setConfirmingReverse(true)}>{t('admin.reverseApprove')}</button>}
                </div>}

            {/* approving a declined request reverses an earlier decision, so make sure it's intended */}
            <Modal isOpen={confirmingReverse} modalStyle="registration-request-modal registration-request-confirm">
                <h3>{t('admin.reverseTitle')}</h3>
                <p>{t('admin.reverseText', {name: `${request.name} ${request.surname}`})}</p>
                <div className="registration-request-actions">
                    <button onClick={()=>setConfirmingReverse(false)}>{t('common.cancel')}</button>
                    <button className="approve" onClick={handleApprove}>{t('admin.reverseApprove')}</button>
                </div>
            </Modal>
        </Modal>
    )
}

export default RegistrationRequestDetailsModal
