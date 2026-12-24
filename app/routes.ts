import { type RouteConfig, index, prefix, route } from "@react-router/dev/routes";

/** The component library is a developer page and is left out of production builds. */
const devRoutes = process.env.NODE_ENV === "production" ? [] : [route("ui-kit", "routes/ui-kit.tsx")];

export default [
  index("routes/entry.tsx"),
  route("bank/:file", "routes/bank.ts"),
  route(":locale", "routes/locale.tsx", [
    index("routes/start.tsx"),
    route("profile", "routes/profile.tsx"),
    route("settings", "routes/settings.tsx"),
    route("help", "routes/help.tsx"),
    route("about", "routes/about.tsx"),
    route("sources", "routes/sources.tsx"),
    route("privacy", "routes/privacy.tsx"),
    route("terms", "routes/terms.tsx"),
    ...devRoutes,
    route(":jurisdiction", "routes/jurisdiction.tsx", [
      index("routes/country.tsx"),
      route(":category", "routes/scope.tsx", [
        index("routes/home.tsx"),
        route("study", "routes/study.tsx"),
        route("search", "routes/search.tsx"),
        route("tools", "routes/tools.tsx"),
        ...prefix("learn", [
          index("routes/learn/index.tsx"),
          route("rules", "routes/learn/rules.tsx"),
          route("topics", "routes/learn/topics.tsx"),
          route("topics/:topic", "routes/learn/topic.tsx"),
          route("directions/:direction", "routes/learn/direction.tsx"),
          route("signs", "routes/learn/signs.tsx"),
          route("signs/trainer", "routes/learn/sign-trainer.tsx"),
          route("signs/:group", "routes/learn/sign-group.tsx"),
          route("markings", "routes/learn/markings.tsx"),
          route("cards", "routes/learn/cards.tsx"),
        ]),
        route("scenarios", "routes/scenarios.tsx"),
        route("scenarios/junctions", "routes/junctions.tsx"),
        route("practice", "routes/practice.tsx"),
        route("practice/topics", "routes/practice-topics.tsx"),
        route("practice/training", "routes/practice-training.tsx"),
        route("practice/topics/:topic", "routes/practice-topic.tsx"),
        route("exam", "routes/exam.tsx"),
        route("results", "routes/results.tsx"),
        route("errors", "routes/errors.tsx"),
        route("progress", "routes/progress.tsx"),
        route("favorites", "routes/favorites.tsx"),
      ]),
    ]),
  ]),
  route("*", "routes/not-found.tsx"),
] satisfies RouteConfig;
