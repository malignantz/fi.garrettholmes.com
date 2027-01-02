<script lang="ts">
  import { REPO_URL } from '../../lib/site';
</script>

<section class="m-section" id="about" aria-labelledby="about-h">
  <details class="m-fold">
  <summary><h2 id="about-h">What this is, and what it is not</h2></summary>
  <p>
    This is a calculator for one question: if you live off a portfolio, how much could you spend
    this year? You pick one of five written-down strategies. It applies it to the numbers you enter, shows the
    answer in today’s dollars, and shows what the same strategy would have done in every past start year the data allows. A
    <em>start year</em> is one past year in which a plan like yours could have begun.
  </p>
  <p>
    Four are standard rules, <a href="#comparison-rules">defined below</a>. The fifth,
    <a href="../vista/">VISTA</a>, (Valuation-Informed Spending Through Amortization), is this site’s own, and most of this page is about it. It works out the year’s spending again each January, in two parts. The <strong>base</strong> is for fixed
    costs: a level amount after inflation. The page works it out, as the most that would have been paid in every
    past start year, unless you type your own figure. The <strong>bonus</strong> is the rest of the year’s spending,
    and it varies. In some past years it was nothing. The base was paid only as long as the money lasted, and a future worse than the
    past could still break it. A <strong>limit on cuts</strong>, on by default, means planned spending may not
    fall more than 25% below last year’s, as far as the money goes. Rises are not capped.
  </p>
  <p>It is not a full financial plan. It does not model:</p>
  <ul>
    <li>taxes beyond one effective rate that you type in;</li>
    <li>separate accounts, withdrawal order, penalties before 59½, or Roth conversions;</li>
    <li>health insurance before Medicare, or long-term care late in life;</li>
    <li>spousal and survivor Social Security benefits.</li>
  </ul>
  <p>
    If you need those, a full planner suits you better; <a href="#other-tools">some are listed at the end</a>.
    It is also not advice: <a href="#disclaimer">the disclaimer</a> says what that means.
  </p>
  <p>
    It was made by Garrett Holmes, as a tool he wanted for his own plan, and published so others can use and
    check it. It is free. It has no ads, no affiliate links, no accounts and no paid tier, and nothing is for
    sale: the international return data it uses may only be used non-commercially. The code is open
    source: <a href={REPO_URL} rel="noopener">{REPO_URL.replace('https://', '')}</a>.
  </p>
  </details>
</section>

<section class="m-section" id="privacy" aria-labelledby="privacy-h">
  <details class="m-fold">
  <summary><h2 id="privacy-h">What “nothing leaves your device” means</h2></summary>
  <p>Precisely:</p>
  <ul>
    <li>
      <strong>The site is static files.</strong> Your browser downloads the pages, the code, the data and the
      fonts from this site once. Every calculation then runs in your browser. There is no server program that
      could receive your numbers.
    </li>
    <li>
      <strong>No analytics, and no request to any other site.</strong> No visitor counter, no fonts or scripts
      from elsewhere. A content security policy sent with every page tells your browser to refuse any request
      to another site, so this is enforced, not only promised. Links to sources open other sites only when you
      click them.
    </li>
    <li>
      <strong>The host sees only what any web host sees.</strong> The files are served by Cloudflare. Like
      any web server, it receives the address of each file your browser asks for, your IP address and your
      browser’s name. It never receives what you type.
    </li>
    <li>
      <strong>A link carries your plan only when you ask for one</strong>, and then only after the <code>#</code>
      in the address. Browsers do not send that part to the server, so the host never sees it. Anyone you
      send the link to does. The address bar is not rewritten as you type.
    </li>
    <li>
      <strong>Saved plans stay in this browser’s local storage.</strong> They are not synced anywhere. Clearing
      the browser’s site data deletes them, so export a plan file if you want a copy.
    </li>
    <li>
      <strong>A pasted Social Security earnings record never goes into a link.</strong> It is kept in local
      storage only if you tick “remember this record on this device”, and it goes into an exported plan file
      only if you choose that when exporting.
    </li>
  </ul>
  </details>
</section>
