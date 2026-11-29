import { Link } from "react-router"
import { useTranslation } from "react-i18next"
import './AdminDashboard.css'
function AdminDashboard() {
    const { t } = useTranslation()
    return (
        <div className="admin-dashboard">
            <h1>{t('admin.dashboardTitle')}</h1>
            <div className="admin-dashboard-links">
                <Link to="/admin/registration-requests">{t('nav.admin.registrationRequests')}</Link>
            </div>
        </div>
    )
}
export default AdminDashboard
