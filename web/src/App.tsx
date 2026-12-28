import { lazy, Suspense, useEffect } from "react";
import { Route, Router, Switch, useLocation } from "wouter";
import { stop } from "./lib/speech";
import { Tour } from "./features/tour/Tour";
import { useStore } from "./lib/store";
import { Failed, Loading } from "./ui/States";
import Home from "./features/home/Home";
import Reader from "./features/reader/Reader";

const Access = lazy(() => import("./features/access/Access"));
const Foundation = lazy(() => import("./features/foundation/Foundation"));
const Custom = lazy(() => import("./features/foundation/Custom"));
const Worksheet = lazy(() => import("./features/worksheet/Worksheet"));
const Chapter = lazy(() => import("./features/chapter/Chapter"));
const Add = lazy(() => import("./features/add/Add"));
const Teacher = lazy(() => import("./features/teacher/Teacher"));
const Modes = lazy(() => import("./features/modes/Modes"));
const Study = lazy(() => import("./features/study/Study"));
const Words = lazy(() => import("./features/words/Words"));
const Grownups = lazy(() => import("./features/foundation/Grownups"));
const ClassPlacement = lazy(() => import("./features/foundation/ClassPlacement"));
const measures = () => import("./features/progress/Measures");
const AccessTest = lazy(() => measures().then((m) => ({ default: m.AccessTest })));
const Levels = lazy(() => measures().then((m) => ({ default: m.Levels })));
const SessionLog = lazy(() => measures().then((m) => ({ default: m.SessionLog })));

export function App() {
  useDisplaySettings();
  return (
    <Router base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
      <a className="skip" href="#main">
        Skip to the content
      </a>
      <TopOnNavigate />
      <Tour />
      <Suspense fallback={<Loading what="Opening" />}>
        <Switch>
          <Route path="/">
            <Home />
          </Route>
          <Route path="/read/:id">{({ id }) => <Reader key={id} id={id} />}</Route>
          <Route path="/access/:id">{({ id }) => <Access key={id} id={id} />}</Route>
          <Route path="/modes">
            <Modes />
          </Route>
          <Route path="/foundation">
            <Foundation />
          </Route>
          <Route path="/foundation/from/:id">{({ id }) => <Foundation key={id} chapterId={id} />}</Route>
          <Route path="/chapter/:id">{({ id }) => <Chapter key={id} id={id} />}</Route>
          <Route path="/worksheet/:id">{({ id }) => <Worksheet key={id} id={id} />}</Route>
          <Route path="/custom">
            <Custom />
          </Route>
          <Route path="/add">
            <Add />
          </Route>
          <Route path="/teacher/:id?">{({ id }) => <Teacher id={id} />}</Route>
          <Route path="/words">
            <Words />
          </Route>
          <Route path="/foundation/grownups">
            <Grownups />
          </Route>
          <Route path="/foundation/class">
            <ClassPlacement />
          </Route>
          <Route path="/study/access">
            <AccessTest />
          </Route>
          <Route path="/study/levels">
            <Levels />
          </Route>
          <Route path="/study/log">
            <SessionLog />
          </Route>
          <Route path="/study">
            <Study />
          </Route>
          <Route>
            <Failed heading="This page does not exist" message="Check the address, or go back to the chapters." />
          </Route>
        </Switch>
      </Suspense>
    </Router>
  );
}

function useDisplaySettings() {
  const { textSize, contrast, spacing, ui } = useStore((s) => s);
  const [path] = useLocation();
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty("--size", String(textSize));
    root.dataset.contrast = contrast ? "high" : "normal";
    root.dataset.spacing = spacing ? "wide" : "normal";
    // Only the student's reading page is fully in Telugu.
    root.lang = ui === "te" && path.includes("/read/") ? "te" : "en";
  }, [textSize, contrast, spacing, ui, path]);
}

function TopOnNavigate() {
  const [path] = useLocation();
  useEffect(() => {
    stop();
    if (!location.hash) scrollTo(0, 0);
  }, [path]);
  return null;
}
