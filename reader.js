import {getDocument} from 'pdfjs-dist/build/pdf.mjs'
import {WorkerMessageHandler} from 'pdfjs-dist/build/pdf.worker.mjs'
window.pdfjsWorker={WorkerMessageHandler}
export const read=data=>getDocument({data,isEvalSupported:false,useSystemFonts:true,useWasm:false}).promise
