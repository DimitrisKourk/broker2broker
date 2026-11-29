import { useState } from "react";
import { useTranslation } from "react-i18next"
import { UseRegistrationRequests } from "../RegistrationRequestsContext/RegistrationRequestsContext";
import RegistrationRequestDetailsModal from "../RegistrationRequestDetailsModal/RegistrationRequestDetailsModal";
import { formatDateTime } from "../../utils/formatDate";
import './RegistrationRequestsTable.css'

const CATEGORIES = [
    {key:'pending', url:'/api/user/admin/pending-registration-requests'},
    {key:'approved', url:'/api/user/admin/approved-registration-requests'},
    {key:'declined', url:'/api/user/admin/declined-registration-requests'},
];

function RegistrationRequestsTable() {
    const context=UseRegistrationRequests();
    const { t } = useTranslation();
    //one modal for the whole table, showing whichever row's Details was clicked
    const [selectedRequest,setSelectedRequest]=useState(null);

    const handleCategoryChange= (category)=> {
        context.setUrl(category.url);
        context.setCategory(category.key);
    }

    const handleDecided= ()=> {
        setSelectedRequest(null);
        context.refresh();
    }

    //pending requests have no decision yet, so those columns are only shown on the other tabs
    const showDecision= context.category!=='pending';
    const decidedByLabel= t(context.category==='declined' ? 'admin.declinedBy' : 'admin.approvedBy');

    return (
        <div className="registration-requests">
            <h1>{t('nav.admin.registrationRequests')}</h1>
            <div className="registration-requests-tabs">
                {CATEGORIES.map(category=>(
                    <button key={category.key}
                        className={context.category===category.key ? 'registration-requests-tab active' : 'registration-requests-tab'}
                        onClick={()=>handleCategoryChange(category)}>
                        {t(`admin.tabs.${category.key}`)}
                    </button>
                ))}
            </div>

            {context.loading ? <p className="registration-requests-empty">{t('common.loading')}</p>
            : context.requests.length===0 ? <p className="registration-requests-empty">{t(`admin.empty.${context.category}`)}</p>
            : (
                <table className="registration-requests-table">
                    <thead>
                        <tr>
                            <th>{t('admin.applicant')}</th>
                            <th>{t('admin.business')}</th>
                            <th>{t('admin.submitted')}</th>
                            {showDecision && <th>{decidedByLabel}</th>}
                            {showDecision && <th>{t('admin.decisionDate')}</th>}
                            <th></th>
                        </tr>
                    </thead>
                    <tbody>
                        {context.requests.map(request=>(
                            <tr key={request.request_id}>
                                <td>{request.name} {request.surname}</td>
                                <td>{request.business_name}</td>
                                <td>{formatDateTime(request.request_date)}</td>
                                {showDecision && <td>{request.approver_name ? `${request.approver_name} ${request.approver_surname}` : '—'}</td>}
                                {showDecision && <td>{formatDateTime(request.decision_date)}</td>}
                                <td className="registration-requests-actions">
                                    <button onClick={()=>setSelectedRequest(request)}>{t('common.details')}</button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            )}

            {selectedRequest &&
                <RegistrationRequestDetailsModal
                    key={selectedRequest.request_id}
                    request={selectedRequest}
                    onClose={()=>setSelectedRequest(null)}
                    onDecided={handleDecided}/>}
        </div>)
}

export default RegistrationRequestsTable
