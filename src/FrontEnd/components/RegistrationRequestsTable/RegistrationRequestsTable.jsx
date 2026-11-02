import { useState } from "react";
import { UseRegistrationRequests } from "../RegistrationRequestsContext/RegistrationRequestsContext";
import RegistrationRequestDetailsModal from "../RegistrationRequestDetailsModal/RegistrationRequestDetailsModal";
import { formatDateTime } from "../../utils/formatDate";
import './RegistrationRequestsTable.css'

const CATEGORIES = [
    {key:'pending', label:'Pending Requests', url:'/api/user/admin/pending-registration-requests'},
    {key:'approved', label:'Approved Requests', url:'/api/user/admin/approved-registration-requests'},
    {key:'declined', label:'Declined Requests', url:'/api/user/admin/declined-registration-requests'},
];

function RegistrationRequestsTable() {
    const context=UseRegistrationRequests();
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
    const decidedByLabel= context.category==='declined' ? 'Declined by' : 'Approved by';

    return (
        <div className="registration-requests">
            <h1>Registration Requests</h1>
            <div className="registration-requests-tabs">
                {CATEGORIES.map(category=>(
                    <button key={category.key}
                        className={context.category===category.key ? 'registration-requests-tab active' : 'registration-requests-tab'}
                        onClick={()=>handleCategoryChange(category)}>
                        {category.label}
                    </button>
                ))}
            </div>

            {context.loading ? <p className="registration-requests-empty">Loading...</p>
            : context.requests.length===0 ? <p className="registration-requests-empty">No {context.category} requests</p>
            : (
                <table className="registration-requests-table">
                    <thead>
                        <tr>
                            <th>Applicant</th>
                            <th>Business</th>
                            <th>Submitted</th>
                            {showDecision && <th>{decidedByLabel}</th>}
                            {showDecision && <th>Decision date</th>}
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
                                    <button onClick={()=>setSelectedRequest(request)}>Details</button>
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
