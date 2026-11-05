import { useState } from "react";
import Modal from "../Modal/Modal";
import CloseWindowX from "../CloseWindowX/CloseWindow";
import { apiFetch } from "../../utils/apiClient";
import { formatDateTime } from "../../utils/formatDate";
import './RegistrationRequestDetailsModal.css'

const DECLINE_REASON_MAX_LENGTH=500; //matches the backend limit / decline_reason column
const STATUS_LABELS={0:'Pending', 1:'Approved', 2:'Declined'};

//every registration field except username/password, which the backend never sends
const REGISTRATION_FIELDS=[
    ['name','Name'],
    ['surname','Surname'],
    ['business_name','Business name'],
    ['afm','AFM'],
    ['area_of_operation','Area of operation'],
    ['email','Email'],
    ['phone_mobile','Mobile phone'],
    ['phone_landline','Landline phone'],
];

function RegistrationRequestDetailsModal({request, onClose, onDecided}) {
    const [declining,setDeclining]=useState(false);
    const [reason,setReason]=useState("");
    const [submitting,setSubmitting]=useState(false);
    const [error,setError]=useState(null);
    const [confirmingReverse,setConfirmingReverse]=useState(false);

    const isPending= request.status===0;
    const isDeclined= request.status===2;
    const approverName= request.approver_name ? `${request.approver_name} ${request.approver_surname}` : null;

    const submitDecision= (path,json)=> {
        setSubmitting(true);
        setError(null);
        apiFetch(path, { method: "PUT", json })
        .then(res=>{
            if (res.success) onDecided();
            else {
                setError(res.errors?.reason ?? res.message ?? "Something went wrong");
                setSubmitting(false);
            }
        })
        .catch(e=>{
            setError("Error during request: " + e);
            setSubmitting(false);
        })
    }

    const handleApprove= ()=> {
        setConfirmingReverse(false);
        submitDecision('/api/user/admin/approve-registration', {request_id: request.request_id});
    }

    const handleDecline= ()=> {
        submitDecision('/api/user/admin/decline-registration', {request_id: request.request_id, reason: reason.trim()});
    }

    return (
        <Modal isOpen={true} modalStyle="registration-request-modal">
            <CloseWindowX onClose={onClose}/>
            <div className="registration-request-content">
                <h2>{request.name} {request.surname}</h2>
                <span className={`registration-request-status status-${request.status}`}>{STATUS_LABELS[request.status]}</span>

                <dl className="registration-request-fields">
                    {REGISTRATION_FIELDS.map(([field,label])=>(
                        <div key={field}>
                            <dt>{label}</dt>
                            <dd>{request[field] || '—'}</dd>
                        </div>
                    ))}
                    <div>
                        <dt>Submitted</dt>
                        <dd>{formatDateTime(request.request_date)}</dd>
                    </div>
                    {!isPending && <>
                        <div>
                            <dt>{isDeclined ? 'Declined by' : 'Approved by'}</dt>
                            <dd>{approverName ?? '—'}</dd>
                        </div>
                        <div>
                            <dt>Decision date</dt>
                            <dd>{formatDateTime(request.decision_date)}</dd>
                        </div>
                    </>}
                </dl>

                {/* kept after a decline is reversed, so it's also shown on approved requests as history */}
                {request.decline_reason &&
                    <div className="registration-request-reason">
                        <h3>{isDeclined ? 'Decline reason' : 'Previously declined for'}</h3>
                        <p>{request.decline_reason}</p>
                    </div>}

                {declining &&
                    <div className="registration-request-decline-form">
                        <label htmlFor="decline-reason">Reason for declining (required)</label>
                        <textarea id="decline-reason" rows={4} maxLength={DECLINE_REASON_MAX_LENGTH}
                            value={reason} onChange={e=>setReason(e.target.value)} autoFocus/>
                        <span className="registration-request-counter">{reason.length}/{DECLINE_REASON_MAX_LENGTH}</span>
                    </div>}

                {error && <p className="registration-request-error">{error}</p>}
            </div>

            {(isPending || isDeclined) &&
                <div className="registration-request-actions">
                    {isPending && !declining && <>
                        <button className="decline" disabled={submitting} onClick={()=>setDeclining(true)}>Decline</button>
                        <button className="approve" disabled={submitting} onClick={handleApprove}>Approve</button>
                    </>}
                    {isPending && declining && <>
                        <button disabled={submitting} onClick={()=>{setDeclining(false); setError(null);}}>Cancel</button>
                        <button className="decline" disabled={submitting || !reason.trim()} onClick={handleDecline}>Confirm decline</button>
                    </>}
                    {isDeclined &&
                        <button className="approve" disabled={submitting} onClick={()=>setConfirmingReverse(true)}>Reverse &amp; approve</button>}
                </div>}

            {/* approving a declined request reverses an earlier decision, so make sure it's intended */}
            <Modal isOpen={confirmingReverse} modalStyle="registration-request-modal registration-request-confirm">
                <h3>Reverse decline?</h3>
                <p>{request.name} {request.surname}'s request will be approved. Approvals are final and can't be reversed.</p>
                <div className="registration-request-actions">
                    <button onClick={()=>setConfirmingReverse(false)}>Cancel</button>
                    <button className="approve" onClick={handleApprove}>Reverse &amp; approve</button>
                </div>
            </Modal>
        </Modal>
    )
}

export default RegistrationRequestDetailsModal
