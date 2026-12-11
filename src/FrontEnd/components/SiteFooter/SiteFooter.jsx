import OsmCredit from '../OsmCredit/OsmCredit'
import './SiteFooter.css'

//footer of the landing page and the members' home; the full data-source credits live on the About page
//osmCredit: the page shows OpenStreetMap neighbourhood names (the home hero's place picker)
export default function SiteFooter({osmCredit=false}) {
    return (
        <footer className="site-footer">
            <p>
                © {new Date().getFullYear()} Broker2Broker
                {osmCredit && <> · <OsmCredit inline/></>}
            </p>
        </footer>
    )
}
