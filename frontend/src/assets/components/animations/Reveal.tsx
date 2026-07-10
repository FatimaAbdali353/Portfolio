import { motion } from "framer-motion";

export default function Reveal({
  children,
  delay = 0,
  float = false
}:{
  children:React.ReactNode;
  delay?:number;
  float?:boolean;
}){

return(
<motion.div

initial={{
 opacity:0,
 y:60,
 scale:0.95
}}

whileInView={{
 opacity:1,
 y:0,
 scale:1
}}

animate={
float
? {
y:[0,-8,0]
}
: undefined
}

transition={{
duration:0.6,
delay,
ease:"easeOut",
repeat: float ? Infinity : 0,
repeatDelay:2
}}

viewport={{
once:true
}}

>

{children}

</motion.div>
)

}