import { useEffect,useState } from "react";
import PropertyCardGrid from "../../../components/PropertyCardGrid/PropertyCardGrid";
import { apiFetch } from "../../../utils/apiClient";
import { UsePropertyCardGrid } from "../../../components/PropertyCardGridContext/PropertyCardGridContext";
function AssociatesProperties() {

    const [properties, setProperties]=useState([]);
    const [loading, setLoading]=useState(true);
    //loading only covers the first fetch: a refresh after a property is saved swaps the cards in place
    const {version}=UsePropertyCardGrid();
      //const [pageNumber,setPageNumber]=useState(1)//use later for pagination

      useEffect(()=>{
          apiFetch('/api/property/get-associates-properties')
                .then(res => {
                    if(res.success===true){
                        setProperties(res.properties);
                    }
                    else console.log("something is wrong")
                })
                .catch(e => {
                    console.log(e)
                })
                .finally(() => setLoading(false))
        },[version])

  return (
    <>
        <PropertyCardGrid properties={properties} loading={loading}/>
    </>
  )
}

export default AssociatesProperties