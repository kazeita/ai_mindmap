// Promes: the covers live under /legacy/anime-guess/squares.
import React, {useEffect, useState} from "react";

const CheckMobile = () => {
    const [width, setWidth] = useState(window.innerWidth);
    const handleWindowSizeChange = () => {
            setWidth(window.innerWidth);
    }

    useEffect(() => {
        window.addEventListener('resize', handleWindowSizeChange);
        return () => {
            window.removeEventListener('resize', handleWindowSizeChange);
        }
    }, []);

    return (width <= 768);
}


const handleImageSrc = (name) => {
    return `/legacy/anime-guess/squares/` + name.replaceAll('/', '').replaceAll(';', '').replaceAll(':', '').replaceAll('?', '').replaceAll('!', '').replaceAll(' ½', '').replaceAll('é', 'e') + ".jpg"
  }


export {CheckMobile, handleImageSrc}