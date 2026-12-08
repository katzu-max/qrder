import fs from "fs";
import path from "path";

const catalog = [
  {
    id: "burger-01",
    name: "Double Big QRDER Burger",
    folder: "foods",
    filename: "double-big-qrder-burger.jpg",
    title: "File:In-N-Out Burger Double Double in Fresno, California.jpg",
    artist: "Thank You (21 Millions+) views",
    license: "CC BY 2.0",
    sourceUrl: "https://commons.wikimedia.org/w/index.php?curid=112571915",
    downloadUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/74/In-N-Out_Burger_Double_Double_in_Fresno%2C_California.jpg/960px-In-N-Out_Burger_Double_Double_in_Fresno%2C_California.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    localPath: "/images/foods/double-big-qrder-burger.jpg"
  },
  {
    id: "burger-02",
    name: "Classic QRDER Cheeseburger",
    folder: "foods",
    filename: "classic-qrder-cheeseburger.jpg",
    title: "File:Cheeseburger.jpg",
    artist: "Renee Comet (photographer)",
    license: "Public domain",
    sourceUrl: "https://commons.wikimedia.org/w/index.php?curid=1635314",
    downloadUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4d/Cheeseburger.jpg/960px-Cheeseburger.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    localPath: "/images/foods/classic-qrder-cheeseburger.jpg"
  },
  {
    id: "burger-03",
    name: "Crispy Chicken Fillet Burger",
    folder: "foods",
    filename: "crispy-chicken-fillet-burger.jpg",
    title: "File:Chick'n Shack, Crispy chicken breast with lettuce, pickles and buttermilk herb mayo.jpg",
    artist: "T.Tseng",
    license: "CC BY 2.0",
    sourceUrl: "https://commons.wikimedia.org/w/index.php?curid=77124016",
    downloadUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/ce/Chick%27n_Shack%2C_Crispy_chicken_breast_with_lettuce%2C_pickles_and_buttermilk_herb_mayo.jpg/960px-Chick%27n_Shack%2C_Crispy_chicken_breast_with_lettuce%2C_pickles_and_buttermilk_herb_mayo.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    localPath: "/images/foods/crispy-chicken-fillet-burger.jpg"
  },
  {
    id: "burger-04",
    name: "BBQ Smoked Bacon Burger",
    folder: "foods",
    filename: "bbq-smoked-bacon-burger.jpg",
    title: "File:Burger King Double Bacon Cheeseburger close up (30596371153).jpg",
    artist: "Willis Lam",
    license: "CC BY-SA 2.0",
    sourceUrl: "https://commons.wikimedia.org/w/index.php?curid=78710265",
    downloadUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1a/Burger_King_Double_Bacon_Cheeseburger_close_up_%2830596371153%29.jpg/960px-Burger_King_Double_Bacon_Cheeseburger_close_up_%2830596371153%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    localPath: "/images/foods/bbq-smoked-bacon-burger.jpg"
  },
  {
    id: "chicken-01",
    name: "1-pc Crispy Chicken w/ Garlic Rice",
    folder: "foods",
    filename: "1pc-crispy-chicken-garlic-rice.jpg",
    title: "File:Crispy Fried Chicken Drumsticks Leg Piece.jpg",
    artist: "Gaurav Dhwaj Khadka",
    license: "CC BY-SA 4.0",
    sourceUrl: "https://commons.wikimedia.org/w/index.php?curid=126320997",
    downloadUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b2/Crispy_Fried_Chicken_Drumsticks_Leg_Piece.jpg/960px-Crispy_Fried_Chicken_Drumsticks_Leg_Piece.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    localPath: "/images/foods/1pc-crispy-chicken-garlic-rice.jpg"
  },
  {
    id: "chicken-02",
    name: "2-pc Crispy Chicken w/ Garlic Rice",
    folder: "foods",
    filename: "2pc-crispy-chicken-garlic-rice.jpg",
    title: "File:Fried-Chicken-Set.jpg",
    artist: "Evan-Amos",
    license: "CC0",
    sourceUrl: "https://commons.wikimedia.org/w/index.php?curid=17033257",
    downloadUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2c/Fried-Chicken-Set.jpg/960px-Fried-Chicken-Set.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    localPath: "/images/foods/2pc-crispy-chicken-garlic-rice.jpg"
  },
  {
    id: "chicken-03",
    name: "Spicy Buffalo Chicken Tenders",
    folder: "foods",
    filename: "spicy-buffalo-chicken-tenders.jpg",
    title: "File:Chicken tenders and french fries - June 2023 - Sarah Stierch.jpg",
    artist: "Missvain",
    license: "CC BY 4.0",
    sourceUrl: "https://commons.wikimedia.org/w/index.php?curid=133113640",
    downloadUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e6/Chicken_tenders_and_french_fries_-_June_2023_-_Sarah_Stierch.jpg/960px-Chicken_tenders_and_french_fries_-_June_2023_-_Sarah_Stierch.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    localPath: "/images/foods/spicy-buffalo-chicken-tenders.jpg"
  },
  {
    id: "rice-01",
    name: "Beef Tapa Rice Bowl w/ Egg",
    folder: "foods",
    filename: "beef-tapa-rice-bowl.jpg",
    title: "File:Tapsilog.jpg",
    artist: "Kguirnela at English Wikipedia",
    license: "CC BY 2.5",
    sourceUrl: "https://commons.wikimedia.org/w/index.php?curid=11387664",
    downloadUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a6/Tapsilog.jpg/960px-Tapsilog.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    localPath: "/images/foods/beef-tapa-rice-bowl.jpg"
  },
  {
    id: "rice-02",
    name: "Sizzling Pork Sisig Rice Bowl",
    folder: "foods",
    filename: "sizzling-pork-sisig-rice-bowl.jpg",
    title: "File:Sisig (Philippines) 02.jpg",
    artist: "Obsidian Soul",
    license: "CC0",
    sourceUrl: "https://commons.wikimedia.org/w/index.php?curid=85167683",
    downloadUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b1/Sisig_%28Philippines%29_02.jpg/960px-Sisig_%28Philippines%29_02.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    localPath: "/images/foods/sizzling-pork-sisig-rice-bowl.jpg"
  },
  {
    id: "rice-03",
    name: "Sweet & Sour Pork Rice Bowl",
    folder: "foods",
    filename: "sweet-sour-pork-rice-bowl.jpg",
    title: "File:Sweet and Sour Pork - RV90 - 22 August 2024.jpg",
    artist: "RegionVisitor90",
    license: "CC0",
    sourceUrl: "https://commons.wikimedia.org/w/index.php?curid=151800201",
    downloadUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/46/Sweet_and_Sour_Pork_-_RV90_-_22_August_2024.jpg/960px-Sweet_and_Sour_Pork_-_RV90_-_22_August_2024.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    localPath: "/images/foods/sweet-sour-pork-rice-bowl.jpg"
  },
  {
    id: "side-01",
    name: "Golden Crispy French Fries (Large)",
    folder: "foods",
    filename: "golden-crispy-fries-large.jpg",
    title: "File:Basket of French Fries.JPG",
    artist: "Ceeseven",
    license: "CC BY-SA 4.0",
    sourceUrl: "https://commons.wikimedia.org/w/index.php?curid=51694939",
    downloadUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/23/Basket_of_French_Fries.JPG/960px-Basket_of_French_Fries.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    localPath: "/images/foods/golden-crispy-fries-large.jpg"
  },
  {
    id: "side-02",
    name: "Golden Crispy French Fries (Regular)",
    folder: "foods",
    filename: "golden-crispy-fries-regular.jpg",
    title: "File:McDonald's French Fries, Canada, 2026-04-04.jpg",
    artist: "Chris Woodrich",
    license: "Public domain",
    sourceUrl: "https://commons.wikimedia.org/w/index.php?curid=184025076",
    downloadUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c8/McDonald%27s_French_Fries%2C_Canada%2C_2026-04-04.jpg/960px-McDonald%27s_French_Fries%2C_Canada%2C_2026-04-04.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    localPath: "/images/foods/golden-crispy-fries-regular.jpg"
  },
  {
    id: "side-03",
    name: "Crispy Onion Rings w/ Aioli",
    folder: "foods",
    filename: "crispy-onion-rings.jpg",
    title: "File:Beer Battered Onion Rings - RV90 - 20241107-133409.jpg",
    artist: "RegionVisitor90",
    license: "CC0",
    sourceUrl: "https://commons.wikimedia.org/w/index.php?curid=155579365",
    downloadUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/76/Beer_Battered_Onion_Rings_-_RV90_-_20241107-133409.jpg/960px-Beer_Battered_Onion_Rings_-_RV90_-_20241107-133409.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    localPath: "/images/foods/crispy-onion-rings.jpg"
  },
  {
    id: "side-04",
    name: "Extra Garlic Sinangag Rice",
    folder: "foods",
    filename: "garlic-sinangag-rice.jpg",
    title: "File:Sinangag Recipe (Garlic Fried Rice).jpg",
    artist: "Joost Nusselder",
    license: "CC BY 2.0",
    sourceUrl: "https://commons.wikimedia.org/w/index.php?curid=112249694",
    downloadUrl: "https://upload.wikimedia.org/wikipedia/commons/b/b4/Sinangag_Recipe_%28Garlic_Fried_Rice%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled",
    localPath: "/images/foods/garlic-sinangag-rice.jpg"
  },
  {
    id: "side-05",
    name: "Extra Signature Chicken Gravy",
    folder: "foods",
    filename: "signature-chicken-gravy.jpg",
    title: "File:Gravy img.jpg",
    artist: "KISUMAR123",
    license: "CC0",
    sourceUrl: "https://commons.wikimedia.org/w/index.php?curid=177744988",
    downloadUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f5/Gravy_img.jpg/960px-Gravy_img.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    localPath: "/images/foods/signature-chicken-gravy.jpg"
  },
  {
    id: "side-06",
    name: "Creamy Mashed Potato Cup",
    folder: "foods",
    filename: "creamy-mashed-potatoes.jpg",
    title: "File:Mashed Potatoes with Beef Gravy.jpg",
    artist: "Horacio Cambeiro",
    license: "CC BY-SA 3.0",
    sourceUrl: "https://commons.wikimedia.org/w/index.php?curid=197707669",
    downloadUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9a/Mashed_Potatoes_with_Beef_Gravy.jpg/960px-Mashed_Potatoes_with_Beef_Gravy.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    localPath: "/images/foods/creamy-mashed-potatoes.jpg"
  },
  {
    id: "bev-01",
    name: "QRDER Ice Cold Refresher (16oz)",
    folder: "drinks",
    filename: "qrder-ice-cold-refresher.jpg",
    title: "File:Strawberry Mojito (Unsplash).jpg",
    artist: "Neha Deshmukh",
    license: "CC0",
    sourceUrl: "https://commons.wikimedia.org/w/index.php?curid=61855706",
    downloadUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1c/Strawberry_Mojito_%28Unsplash%29.jpg/960px-Strawberry_Mojito_%28Unsplash%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    localPath: "/images/drinks/qrder-ice-cold-refresher.jpg"
  },
  {
    id: "bev-02",
    name: "Classic Brown Sugar Milk Tea",
    folder: "drinks",
    filename: "brown-sugar-milk-tea.jpg",
    title: "File:Pearl Milk Tea in Chun Shui Tang.jpg",
    artist: "Battlesnake1",
    license: "CC0",
    sourceUrl: "https://commons.wikimedia.org/w/index.php?curid=148903552",
    downloadUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/53/Pearl_Milk_Tea_in_Chun_Shui_Tang.jpg/960px-Pearl_Milk_Tea_in_Chun_Shui_Tang.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    localPath: "/images/drinks/brown-sugar-milk-tea.jpg"
  },
  {
    id: "bev-03",
    name: "Iced House Calamansi Lemonade",
    folder: "drinks",
    filename: "calamansi-lemonade.jpg",
    title: "File:Calamansi juice (Filipino lemonade).jpg",
    artist: "Obsidian Soul",
    license: "CC0",
    sourceUrl: "https://commons.wikimedia.org/w/index.php?curid=88939081",
    downloadUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c2/Calamansi_juice_%28Filipino_lemonade%29.jpg/960px-Calamansi_juice_%28Filipino_lemonade%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    localPath: "/images/drinks/calamansi-lemonade.jpg"
  },
  {
    id: "bev-04",
    name: "Hot Brewed Batangas Barako Coffee",
    folder: "drinks",
    filename: "batangas-barako-coffee.jpg",
    title: "File:A small cup of coffee.JPG",
    artist: "Julius Schorzman",
    license: "CC BY-SA 2.0",
    sourceUrl: "https://commons.wikimedia.org/w/index.php?curid=107645",
    downloadUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/45/A_small_cup_of_coffee.JPG/960px-A_small_cup_of_coffee.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    localPath: "/images/drinks/batangas-barako-coffee.jpg"
  },
  {
    id: "bev-05",
    name: "Chilled Bottled Water (500ml)",
    folder: "drinks",
    filename: "chilled-bottled-water.jpg",
    title: "File:A bottle of cold water with droplets.jpg",
    artist: "Philsacor",
    license: "CC0",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:A_bottle_of_cold_water_with_droplets.jpg",
    downloadUrl: "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/35/A_bottle_of_cold_water_with_droplets.jpg/960px-A_bottle_of_cold_water_with_droplets.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    localPath: "/images/drinks/chilled-bottled-water.jpg"
  }
];

async function downloadAll() {
  console.log("Starting download of 21 verified menu photographs...\n");

  const basePublicDir = path.resolve(process.cwd(), "public/images");
  fs.mkdirSync(path.join(basePublicDir, "foods"), { recursive: true });
  fs.mkdirSync(path.join(basePublicDir, "drinks"), { recursive: true });

  const summary = [];

  for (const item of catalog) {
    const destPath = path.join(basePublicDir, item.folder, item.filename);
    console.log(`Downloading [${item.id}] ${item.name} -> ${item.localPath}`);

    try {
      const res = await fetch(item.downloadUrl, {
        headers: { 'User-Agent': 'QRDER-Educational-Prototype/1.0 (https://github.com/qrder; contact@qrder.local)' }
      });

      if (!res.ok) {
        throw new Error(`HTTP ${res.status} ${res.statusText}`);
      }

      const buffer = Buffer.from(await res.arrayBuffer());
      fs.writeFileSync(destPath, buffer);
      const sizeKb = Math.round(buffer.length / 1024);

      console.log(`  ✓ Saved ${sizeKb} KB to ${destPath}`);
      summary.push({
        id: item.id,
        name: item.name,
        localPath: item.localPath,
        sizeKb,
        artist: item.artist,
        license: item.license,
        sourceUrl: item.sourceUrl
      });
    } catch (err) {
      console.error(`  ✗ Error downloading ${item.id}:`, err.message);
    }
  }

  // Save the manifest JSON for reference and documentation
  const manifestPath = path.resolve(process.cwd(), "data/image-manifest.json");
  fs.writeFileSync(manifestPath, JSON.stringify(summary, null, 2), "utf-8");
  console.log(`\nAll downloads finished! Manifest written to ${manifestPath}`);
}

downloadAll().catch(err => {
  console.error("Download failed:", err);
  process.exit(1);
});
