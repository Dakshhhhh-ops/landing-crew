# SonarQube Cloud setup

One-time setup for the project owner. It costs nothing: the scanned fork is public.

1. **Sign in.** Open https://sonarcloud.io and sign in with the GitHub account that owns the `seerr` fork.
2. **Import the account.** Select **+ > Create new organization**, then **GitHub**. Give the SonarQubeCloud app access to `seerr` only. Choose the **Free** plan. The **SonarQube for OSS** plan also works and costs nothing. Don't start a Team trial.
3. **Import the project.** Select **+ > Analyze new project** and pick `seerr`. Check that its main branch is `develop`.
4. **Turn off automatic analysis.** In the project, go to **Administration > Analysis Method** and switch **Automatic Analysis** off. While it is on, the crew's scans fail.
5. **Check the quality gate.** Use the gate the event asks for and leave its conditions alone.
6. **Create a token.** Go to **My account > Access Tokens**, name it `landing-crew`, choose 7 or 30 days, and copy it. It is shown only once.
7. **Save it.** Open `C:/Users/daksh/.landing-crew.env` in a text editor and add these lines. Both keys are on the project's **Information** page.

   ```
   SONAR_TOKEN=<the token>
   SONAR_PROJECT_KEY=<project key>
   SONAR_ORGANIZATION=<organization key>
   ```

Keep the token out of chat, commits and screenshots. If it leaks, revoke it on the same page and make a new one.

## Before the first night

- **Free about 500 MB of disk.** The first scan downloads about 96 MB (the scanner engine and a Java runtime) into `~/.sonar`, then unpacks it. Java does not need to be installed.
- **Scan `develop` once.** Pull requests are compared with the last scan of the main branch. The first main-branch scan says "not computed", which is expected.
- **Say which files are tests.** Set this in the shell that starts the crew. Without it, SonarQube counts test files as product code, and repeated test setup fails the duplication rule:

  ```bash
  export SONAR_SCANNER_JSON_PARAMS='{"sonar.sources":"server,src","sonar.tests":"server,src","sonar.test.inclusions":"**/*.test.ts,**/*.test.tsx,server/test/**","sonar.exclusions":"**/*.test.ts,**/*.test.tsx,server/test/**"}'
  ```
- **Make the check required.** In the fork, protect `develop` and require "SonarCloud Code Analysis". A failed scan then blocks the merge.
- **Open the night's pull request inside the fork**, from the night branch into `develop`. Don't open it against the upstream project. The free plan scans only the main branch and pull requests into it.

Sources: [plans](https://docs.sonarsource.com/sonarqube-cloud/administering-sonarcloud/managing-subscription/subscription-plans), [importing from GitHub](https://docs.sonarsource.com/sonarqube-cloud/administering-sonarcloud/managing-organization/creating-organization/importing-github-organization), [automatic analysis](https://docs.sonarsource.com/sonarqube-cloud/analyzing-source-code/automatic-analysis), [tokens](https://docs.sonarsource.com/sonarqube-cloud/managing-your-account/managing-tokens), [pull requests](https://docs.sonarsource.com/sonarqube-cloud/improving/pull-request-analysis), [quality gates](https://docs.sonarsource.com/sonarqube-cloud/standards/managing-quality-gates/introduction-to-quality-gates).
