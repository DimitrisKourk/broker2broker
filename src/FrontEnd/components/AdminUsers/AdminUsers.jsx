import { useState, useEffect, useCallback } from "react";
import { useTranslation } from "react-i18next"
import { apiFetch } from "../../utils/apiClient";
import { roleGroup } from "../../utils/roles";
import AdminUserModal from "../AdminUserModal/AdminUserModal";
import '../RegistrationRequestsTable/RegistrationRequestsTable.css'
import './AdminUsers.css'

//case- and accent-insensitive, like the backend's normalize_text(), so "δημητρης" finds "Δημήτρης"
const normalize= (text)=> (text ?? "").normalize("NFD").replace(/\p{Diacritic}/gu,"").toLowerCase().replace(/ς/g,"σ");

//every user, any status, for admins: one row per user, Details opens their primary unit and add-on regions
function AdminUsers() {
    const [users,setUsers]=useState([]);
    const [loading,setLoading]=useState(true);
    const [error,setError]=useState(null);
    const [filter,setFilter]=useState("");
    //kept as an id so the modal shows the refreshed row after a change
    const [selectedUserId,setSelectedUserId]=useState(null);
    const { t } = useTranslation();

    const loadUsers= useCallback(()=>{
        return apiFetch('/api/user/all')
        .then(res=>{
            if(res.success){
                setUsers(res.users);
                setError(null);
            }
            else setError(res.message ?? t('common.somethingWrong'));
        })
        .catch(e=>setError(t('admin.requestError', {error: String(e)})))
        .finally(()=>setLoading(false));
    },[t]);

    useEffect(()=>{
        loadUsers();
    },[loadUsers]);

    const words= normalize(filter).split(/\s+/).filter(Boolean);
    const visibleUsers= users.filter(user=>{
        const haystack= normalize(`${user.username} ${user.name} ${user.surname} ${user.business_name} ${user.email}`);
        return words.every(word=>haystack.includes(word));
    });
    const selectedUser= users.find(user=>user.user_id===selectedUserId);

    return (
        <div className="registration-requests admin-users">
            <h1>{t('nav.admin.users')}</h1>
            <input className="admin-users-filter" type="search" value={filter}
                   placeholder={t('admin.users.filterPlaceholder')} onChange={e=>setFilter(e.target.value)}/>

            {loading ? <p className="registration-requests-empty">{t('common.loading')}</p>
            : error ? <p className="registration-request-error">{error}</p>
            : visibleUsers.length===0 ? <p className="registration-requests-empty">{t('admin.users.empty')}</p>
            : (
                <table className="registration-requests-table">
                    <thead>
                        <tr>
                            <th>{t('common.username')}</th>
                            <th>{t('admin.users.name')}</th>
                            <th>{t('admin.business')}</th>
                            <th>{t('admin.users.status')}</th>
                            <th>{t('admin.homeUnit')}</th>
                            <th></th>
                        </tr>
                    </thead>
                    <tbody>
                        {visibleUsers.map(user=>(
                            <tr key={user.user_id}>
                                <td>{user.username}</td>
                                <td>{user.name} {user.surname}</td>
                                <td>{user.business_name || '—'}</td>
                                <td>
                                    <span className={`admin-users-status role-${roleGroup(user.role)}`}>
                                        {t(`admin.users.roles.${user.role}`, {defaultValue: user.role_name ?? String(user.role)})}
                                    </span>
                                </td>
                                <td>{user.home_unit_name ? `Π.Ε. ${user.home_unit_name}` : '—'}</td>
                                <td className="registration-requests-actions">
                                    <button onClick={()=>setSelectedUserId(user.user_id)}>{t('common.details')}</button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            )}

            {selectedUser &&
                <AdminUserModal
                    key={selectedUser.user_id}
                    user={selectedUser}
                    onClose={()=>setSelectedUserId(null)}
                    onChanged={loadUsers}/>}
        </div>)
}

export default AdminUsers
