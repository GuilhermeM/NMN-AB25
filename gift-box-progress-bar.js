(function () {
  try {
    /* main variables */
    var debug = 0;
    var variation_name = "";
    var $;
    /* all Pure helper functions */

    function waitForElement(selector, trigger, delayInterval, delayTimeout) {
      var interval = setInterval(function () {
        if (
          document &&
          document.querySelector(selector) &&
          document.querySelectorAll(selector).length > 0
        ) {
          clearInterval(interval);
          trigger();
        }
      }, delayInterval);
      setTimeout(function () {
        clearInterval(interval);
      }, delayTimeout);
    }

      const progreeBar=
        `<div class="eg-wrap eg-progress-wrapper">
          <p class="eg-headline">
            Add <strong class="eg-highlight">3 more items</strong> to unlock your
            <strong class="eg-highlight">Limited Edition Box!</strong>
          </p>

          <div class="eg-progress-row">
            <div class="eg-progress">
              <!-- left filled pill -->
              <div class="eg-step eg-step-first">
                <span class="eg-check-circle">
                  <img src="https://cdn.shopify.com/s/files/1/2556/8900/files/rightIcon.png?v=1763558319" alt="check" />
                </span>
                <span class="eg-step-label">1 item</span>
              </div>

              <!-- neutral steps -->
              <div class="eg-step">
                <span class="eg-step-label">2 items</span>
              </div>
              <div class="eg-step">
                <span class="eg-step-label">3 items</span>
              </div>
              <div class="eg-step eg-step-last">
                <span class="eg-step-label">4+ items</span>
              </div>
            </div>

            <!-- gift icon outside the bar -->
            <div class="eg-gift-wrap">
              <img class="eg-gift" src="https://cdn.shopify.com/s/files/1/2556/8900/files/arcticons_samsung-galaxy-gift.png?v=1763558314" alt="gift" />
            </div>
          </div>
        </div>`;

    /***************** CART COUNT FUNCTION *****************/
    function egGetQualifyingItemCount() {
      let total = 0;

      const items = document.querySelectorAll("#slidecarthq .items .item");

      items.forEach(item => {
        const titleEl = item.querySelector(".main-top-left .title");
        const qtyEl = item.querySelector(".quantity-selector input[type='text']");

        if (!titleEl || !qtyEl) return;

        const title = titleEl.innerText.trim().toLowerCase();
        const qty = parseInt(qtyEl.value.trim()) || 0;

        if (
          title.includes("chain extender") ||
          title.includes("gift box") ||
          title.includes("custom name necklace")
        ) {
          return;
        }

        total += qty;
      });

      return total;
    }

    /***************** MAIN UI UPDATE FUNCTION *****************/
    function egUpdateProgressUI() {
      const wrap = document.querySelector(".eg-progress-wrapper");
      if (!wrap) return;

      const count = egGetQualifyingItemCount();

      const headline = wrap.querySelector(".eg-headline");
      const steps = wrap.querySelectorAll(".eg-step");

      /** UPDATE HEADLINE **/
      if (count >= 4) {
        headline.innerHTML = `🎁 You'll receive the <strong class="eg-highlight">Limited Edition Box!</strong>`;
      } else if (count === 0) {
        headline.innerHTML = `Add <strong class="eg-highlight">4 items</strong> to unlock your <strong class="eg-highlight">Limited Edition Box!</strong>`;
      } else {
        let r = 4 - count;
        headline.innerHTML = `Add <strong class="eg-highlight">${r} more items</strong> to get your <strong class="eg-highlight">Limited Edition Box!</strong>`;
      }

      /** LOOP THROUGH ALL 4 STEPS **/
      steps.forEach((step, index) => {
        let stepNumber = index + 1;

        // Step is filled
        if (count >= stepNumber) {
          step.classList.add("eg-active");
          step.style.background = count >= 4 ? "gold" : "#54684E";
          step.style.color = "#fff";

          // add check icon only to filled steps
          if (!step.querySelector(".eg-check-circle")) {
            step.insertAdjacentHTML(
              "afterbegin",
              `
              <span class="eg-check-circle">
                <img src="https://cdn.shopify.com/s/files/1/2556/8900/files/rightIcon.png?v=1763558319" />
              </span>`
            );
          }

        } else {
          // Step NOT filled
          step.classList.remove("eg-active");
          step.style.background = "#fff";
          step.style.color = "#000";

          // remove check icon if exists
          let icon = step.querySelector(".eg-check-circle");
          if (icon) icon.remove();
        }
      });
    }

    /***************** AJAX OBSERVER (for add/remove) *****************/
    let origSend = XMLHttpRequest.prototype.send;
    XMLHttpRequest.prototype.send = function () {
      this.addEventListener("load", function () {
        if (this.responseURL.includes("/cart.js")) {
          egUpdateProgressUI();
        }
      });
      return origSend.apply(this, arguments);
    };


    /***************** INIT MINI CART *****************/
    function initMiniCart() {
      document.body.classList.add('EG-AB16-MINICART');
      const announcement = document.querySelector(".slidecarthq > .announcements");
      if (announcement && !document.querySelector(".eg-progress-wrapper")) {
        announcement.insertAdjacentHTML("afterend", progreeBar);
        egUpdateProgressUI();
      }
    }

    /* Initialize variation */
    waitForElement('.slidecarthq > .announcements', initMiniCart, 50, 15000);
  } catch (e) {
    if (debug) console.log(e, "error in Test" + variation_name);
  }
})();