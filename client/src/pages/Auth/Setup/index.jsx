import { useState } from "react";

import Welcome from "./steps/Welcome";
import Name from "./steps/Name";
import Goals from "./steps/Goals";
import Focus from "./steps/Focus";
import Complete from "./steps/Complete";
import { getStoredUser } from "../../../utils/storage";

const Setup = () => {

    const [step, setStep] = useState(0);

    // Answers from every step live here, so the last step can save them all.
    const [answers, setAnswers] = useState({
        name: getStoredUser()?.name || "",
        goals: [],
        focusAreas: [],
    });

    const nextStep = () => setStep(prev => prev + 1);

    const update = (field, value) =>
        setAnswers(prev => ({ ...prev, [field]: value }));

    switch(step){

        case 0:
            return <Welcome nextStep={nextStep}/>;

        case 1:
            return <Name nextStep={nextStep} name={answers.name} setName={(v) => update("name", v)}/>;

        case 2:
            return <Goals nextStep={nextStep} goals={answers.goals} setGoals={(v) => update("goals", v)}/>;

        case 3:
            return <Focus nextStep={nextStep} focusAreas={answers.focusAreas} setFocusAreas={(v) => update("focusAreas", v)}/>;

        case 4:
            return <Complete answers={answers}/>;

        default:
            return <Welcome nextStep={nextStep}/>;
    }

}

export default Setup;
