import React from 'react'
import { useTranslation } from "react-i18next"
import './About.css'

//the ELSTAT, OpenStreetMap and Hellenic Cadastre credits their licences require (see db/data/README.md); the OSM one is also shown next to the data
const About = () => {
    const { t } = useTranslation()
    return (
        <main className='main about-page'>
            <h1>{t('about.title')}</h1>
            <section className="about-sources" aria-labelledby="about-sources-title">
                <h2 id="about-sources-title">{t('about.sources.title')}</h2>
                <p>
                    {t('about.sources.elstat')}{' '}
                    <a href="https://www.statistics.gr" target="_blank" rel="noopener noreferrer">https://www.statistics.gr</a>
                </p>
                <p>{t('about.sources.elstatModified')}</p>
                <p>
                    {t('about.sources.osm')}{' '}
                    <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">{t('about.sources.osmLink')}</a>
                </p>
                <p>
                    {t('about.sources.cadastre')}{' '}
                    <a href="https://www.ktimatologio.gr" target="_blank" rel="noopener noreferrer">https://www.ktimatologio.gr</a>
                </p>
            </section>
        </main>
    )
}
export default About
