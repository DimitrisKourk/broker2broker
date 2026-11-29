import './SiteFooter.css'

//data-source credits the ELSTAT and OpenStreetMap licences require wherever location data is shown (see db/data/README.md)
export default function SiteFooter() {
    return (
        <footer className="site-footer">
            <p>
                Πηγή: Ελληνική Στατιστική Αρχή (ΕΛΣΤΑΤ), «Μητρώο Δήμων, Κοινοτήτων &amp; Οικισμών» (SKA01),
                «Διοικητικές Μεταβολές» (SMD02) και Απογραφή Πληθυσμού-Κατοικιών 2021.{' '}
                <a href="https://www.statistics.gr" target="_blank" rel="noopener noreferrer">https://www.statistics.gr</a>
            </p>
            <p>
                Τα δεδομένα έχουν τροποποιηθεί σε σχέση με την αρχική δημοσιευμένη μορφή τους.
                Η ΕΛΣΤΑΤ δεν φέρει ευθύνη για το αποτέλεσμα της τροποποίησης.
            </p>
            <p>
                Δεδομένα γειτονιών ©{' '}
                <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">Συντελεστές του OpenStreetMap</a>
            </p>
        </footer>
    )
}
