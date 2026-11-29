import { useState } from "react";
import { useTranslation } from "react-i18next"
import Modal from "../Modal/Modal";
import CloseWindowX from "../CloseWindowX/CloseWindow";
import RegionalUnitSelect from "../RegionalUnitSelect/RegionalUnitSelect";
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
    const [confirmingUnitChange,setConfirmingUnitChange]=useState(false);
    //the verified primary regional unit: sent with the approval (preset to the unit of the broker's proposed office),
    //or, once approved, the admin's change of it (preset to the current one)
    const [homeUnitId,setHomeUnitId]=useState((request.status===1 ? request.home_location_id : request.proposed_unit_id) ?? "");
    const { t } = useTranslation();

    const isPending= request.status===0;
    const isDeclined= request.status===2;
    const approverName= request.approver_name ? `${request.approver_name} ${request.approver_surname}` : null;
    const canApprove= isPending || isDeclined;

    const isApproved= request.status===1;
    //an approved broker's current unit, for the change form; Save stays off until it's changed
    const currentUnitId= request.home_location_id ?? "";
    const unitChanged= isApproved && homeUnitId!==currentUnitId;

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

    const handleUnitChange= ()=> {
        setConfirmingUnitChange(false);
        submitDecision(`/api/user/admin/home-location/${request.user_id}`, {home_location_id: homeUnitId});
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

                {(canApprove || isApproved) && !declining &&
                    <RegionalUnitSelect id="home-unit" label={t(isApproved ? 'admin.homeUnit' : 'admin.homeUnitRequired')}
                        value={homeUnitId} onChange={setHomeUnitId} disabled={submitting}
                        proposedUnitId={request.proposed_unit_id}/>}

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

            {isApproved &&
                <div className="registration-request-actions">
                    <button className="approve" disabled={submitting || !homeUnitId || !unitChanged}
                            onClick={()=>setConfirmingUnitChange(true)}>{t('admin.saveHomeUnit')}</button>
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

            {/* the primary unit decides which properties the broker can see */}
            <Modal isOpen={confirmingUnitChange} modalStyle="registration-request-modal registration-request-confirm">
                <h3>{t('admin.changeHomeUnitTitle')}</h3>
                <p>{t('admin.changeHomeUnitText', {name: `${request.name} ${request.surname}`})}</p>
                <div className="registration-request-actions">
                    <button onClick={()=>setConfirmingUnitChange(false)}>{t('common.cancel')}</button>
                    <button className="approve" onClick={handleUnitChange}>{t('admin.saveHomeUnit')}</button>
                </div>
            </Modal>
        </Modal>
    )
}

export default RegistrationRequestDetailsModal
