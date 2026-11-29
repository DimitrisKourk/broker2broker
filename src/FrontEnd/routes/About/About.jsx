import React from 'react'
import { useTranslation } from "react-i18next"
import './About.css'
const About = () => {
    const { t } = useTranslation()
    return (
        <div className='main'>{t('about.title')}</div>
    )
}
export default About
