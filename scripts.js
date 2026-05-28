const pokemonGrid = document.getElementById("pokemon-grid");
      const searchInput = document.getElementById("search-input");
      const modalOverlay = document.getElementById("modal-overlay");
      const closeModalBtn = document.getElementById("close-modal");
      const modalBody = document.getElementById("modal-body-content");
      const modalContent = document.querySelector(".modal-content");

      const POKEMON_LIMIT = 151; 
      const API_URL = "https://pokeapi.co/api/v2/";
      let localPokemonList = [];

      async function initApp() {
        pokemonGrid.innerHTML = `<div class="loading-msg">Membuka lembar Pokédex...</div>`;
        try {
          const response = await fetch(
            `${API_URL}pokemon?limit=${POKEMON_LIMIT}`,
          );
          const data = await response.json();

          // Ambil data detail secara paralel agar super cepat
          const detailPromises = data.results.map((pokemon) =>
            fetch(pokemon.url).then((res) => res.json()),
          );
          localPokemonList = await Promise.all(detailPromises);

          renderGrid(localPokemonList);
        } catch (error) {
          console.error("Error loading data:", error);
          pokemonGrid.innerHTML = `<div class="error-msg">Gagal terhubung ke PokéAPI. Silakan refresh halaman.</div>`;
        }
      }

      function renderGrid(dataList) {
        pokemonGrid.innerHTML = "";

        if (dataList.length === 0) {
          pokemonGrid.innerHTML = `<div class="error-msg">Pokémon tidak ditemukan.</div>`;
          return;
        }

        dataList.forEach((pokemon) => {
          const mainType = pokemon.types[0].type.name;
          const typeColor = getComputedStyle(document.documentElement)
            .getPropertyValue(`--type-${mainType}`)
            .trim();

          const card = document.createElement("div");
          card.classList.add("pokemon-card");
          card.style.borderColor = `${typeColor}25`; 

          const pokeId = pokemon.id.toString().padStart(3, "0");
          const imgSrc =
            pokemon.sprites.other["official-artwork"].front_default;

          const typesHTML = pokemon.types
            .map(
              (t) =>
                `<span class="type-badge" style="background-color: var(--type-${t.type.name})">${t.type.name}</span>`,
            )
            .join("");

          card.innerHTML = `
                    <div class="card-id">#${pokeId}</div>
                    <img src="${imgSrc}" alt="${pokemon.name}" class="card-image" loading="lazy">
                    <h3 class="card-name">${pokemon.name}</h3>
                    <div class="card-types">${typesHTML}</div>
                `;

          card.addEventListener("click", () => openPokemonDetail(pokemon));
          pokemonGrid.appendChild(card);
        });
      }

      searchInput.addEventListener("input", (e) => {
        const searchTerm = e.target.value.toLowerCase().trim();
        const filteredList = localPokemonList.filter(
          (pokemon) =>
            pokemon.name.toLowerCase().includes(searchTerm) ||
            pokemon.id.toString().includes(searchTerm),
        );
        renderGrid(filteredList);
      });

      async function openPokemonDetail(pokemon) {
        const mainType = pokemon.types[0].type.name;
        const typeColor = getComputedStyle(document.documentElement)
          .getPropertyValue(`--type-${mainType}`)
          .trim();

        modalContent.style.setProperty("--dynamic-type-color", typeColor);

        renderModalBaseInfo(pokemon);

        // Tampilkan modal overlay
        modalOverlay.classList.add("active");
        document.body.style.overflow = "hidden";

        try {
          const evoChainData = await fetchEvolutionChain(pokemon.id);
          renderEvolutionChain(evoChainData);
        } catch (error) {
          console.error("Evolution track error:", error);
          const loadingDiv = document.getElementById("evo-loading");
          if (loadingDiv) loadingDiv.innerHTML = "Data evolusi tidak tersedia.";
        }
      }

      function renderModalBaseInfo(pokemon) {
        const imgSrc = pokemon.sprites.other["official-artwork"].front_default;
        const typesHTML = pokemon.types
          .map(
            (t) =>
              `<span class="type-badge" style="background-color: var(--type-${t.type.name})">${t.type.name}</span>`,
          )
          .join("");

        const statLabels = {
          hp: "HP",
          attack: "ATK",
          defense: "DEF",
          "special-attack": "S.ATK",
          "special-defense": "S.DEF",
          speed: "SPD",
        };

        const statsHTML = pokemon.stats
          .map((stat) => {
            const displayPercent = Math.min(100, (stat.base_stat / 180) * 100);
            return `
                    <div class="stat-row">
                        <span class="stat-name">${statLabels[stat.stat.name]}</span>
                        <span class="stat-value">${stat.base_stat}</span>
                        <div class="stat-bar-bg">
                            <div class="stat-bar-fill" data-percent="${displayPercent}"></div>
                        </div>
                    </div>
                `;
          })
          .join("");

        modalBody.innerHTML = `
                <div class="modal-header">
                    <img src="${imgSrc}" alt="${pokemon.name}" class="modal-image">
                    <h2 class="modal-name">${pokemon.name}</h2>
                    <div class="card-types" style="margin-top: 0.6rem">${typesHTML}</div>
                </div>
                
                <div class="stats-section">
                    <h3>Base Stats</h3>
                    <div class="stats-container">${statsHTML}</div>
                </div>

                <div class="evolution-section">
                    <h3>Evolution Chain</h3>
                    <div id="evo-loading" class="loading-msg" style="font-size: 0.85rem; padding: 1rem;">Melacak silsilah evolusi...</div>
                    <div id="evolution-chain-target" class="evolution-chain-container"></div>
                </div>
            `;

        setTimeout(() => {
          const bars = modalBody.querySelectorAll(".stat-bar-fill");
          bars.forEach((bar) => {
            bar.style.width = bar.dataset.percent + "%";
          });
        }, 50);
      }

      async function fetchEvolutionChain(pokemonId) {
        // A. Harus lewat data species untuk mendapatkan objek URL evolution chain
        const speciesRes = await fetch(
          `${API_URL}pokemon-species/${pokemonId}`,
        );
        if (!speciesRes.ok) throw new Error();
        const speciesData = await speciesRes.json();

        const evoRes = await fetch(speciesData.evolution_chain.url);
        if (!evoRes.ok) throw new Error();
        const evoData = await evoRes.json();

        let evoArr = [];
        let currentEvo = evoData.chain;

        while (currentEvo) {
          const name = currentEvo.species.name;
          const pRes = await fetch(`${API_URL}pokemon/${name}`);
          if (pRes.ok) {
            const pData = await pRes.json();
            evoArr.push({
              name: name,
              image:
                pData.sprites.front_default ||
                pData.sprites.other["official-artwork"].front_default,
              fullData: pData,
            });
          }
          currentEvo = currentEvo.evolves_to[0]; 
        }
        return evoArr;
      }

      function renderEvolutionChain(evoList) {
        const loadingDiv = document.getElementById("evo-loading");
        const targetDiv = document.getElementById("evolution-chain-target");

        if (loadingDiv) loadingDiv.remove();

        if (evoList.length <= 1) {
          targetDiv.innerHTML = `<p style="color: var(--text-secondary); font-size: 0.85rem; padding: 0.5rem 0;">Pokémon ini tidak memiliki silsilah evolusi.</p>`;
          return;
        }

        targetDiv.innerHTML = "";
        evoList.forEach((step, index) => {
          const item = document.createElement("div");
          item.classList.add("evo-item");
          item.innerHTML = `
                    <img src="${step.image}" alt="${step.name}">
                    <p>${step.name}</p>
                `;

          item.addEventListener("click", () => {
            openPokemonDetail(step.fullData);
          });

          targetDiv.appendChild(item);

          if (index < evoList.length - 1) {
            const arrow = document.createElement("div");
            arrow.classList.add("evo-arrow");
            arrow.innerHTML = "&#10142;";
            targetDiv.appendChild(arrow);
          }
        });
      }

      function closeModal() {
        modalOverlay.classList.remove("active");
        document.body.style.overflow = "";
      }

      closeModalBtn.addEventListener("click", closeModal);
      modalOverlay.addEventListener("click", (e) => {
        if (e.target === modalOverlay) closeModal();
      });
      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && modalOverlay.classList.contains("active"))
          closeModal();
      });

      initApp();